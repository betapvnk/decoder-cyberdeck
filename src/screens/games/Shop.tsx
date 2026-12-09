import { useEffect, useRef, useState } from 'react'
import { BackBar } from '../../components/ui/BackBar'
import { ShardCounter } from '../../components/ShardCounter'
import { SKINS, UNLOCKS, type SkinId } from '../../data/album'
import { ECONOMY, SHOP_ITEMS, type HeartStyle, type ShopItem } from '../../data/shop'
import { useDeckRoute } from '../../hooks/useDeckRoute'
import { setSkin, useProgress } from '../../hooks/useProgress'
import { buyItem, equipHeart, useWallet } from '../../hooks/useWallet'
import { needLabel } from '../../lib/shards'
import { drawHeart } from './pulseDraw'

/** Where each earned (not buyable) skin comes from. */
const EARNED_FROM: Partial<Record<SkinId, string>> = {
  amber: '7 DAY STREAK',
  ice: 'DECODE 7 SIGNALS',
  ghost: 'FIND A SECRET CODE',
}

function CrtSwatch({ skin }: { skin: SkinId }) {
  return (
    <div className="skin-preview shop-swatch" data-skin={skin} aria-hidden="true">
      <b>DEC</b>
      <i />
      <i />
    </div>
  )
}

function HeartSwatch({ style }: { style: HeartStyle }) {
  const ref = useRef<HTMLCanvasElement>(null)
  useEffect(() => {
    const c = ref.current
    const ctx = c?.getContext('2d')
    if (!c || !ctx) return
    ctx.setTransform(2, 0, 0, 2, 0, 0)
    ctx.clearRect(0, 0, 44, 40)
    drawHeart(ctx, 22, 21, 15, 0, 0.25, false, 0, style)
  }, [style])
  return (
    <div className="shop-swatch" aria-hidden="true">
      <canvas ref={ref} width={88} height={80} />
    </div>
  )
}

type RowProps = {
  swatch: React.ReactNode
  name: string
  blurb: string
  on: boolean
  button: React.ReactNode
}

function Row({ swatch, name, blurb, on, button }: RowProps) {
  return (
    <li className={on ? 'shop-item is-on' : 'shop-item'}>
      {swatch}
      <div className="shop-info">
        <p className="shop-name">{name}</p>
        <p className="shop-blurb">{blurb}</p>
      </div>
      {button}
    </li>
  )
}

/** SHOP: spend SHARDS on CRT colour skins and PULSE heart skins. */
export function Shop() {
  const { navigate } = useDeckRoute()
  const wallet = useWallet()
  const p = useProgress()
  const [toast, setToast] = useState('')

  const buyButton = (item: ShopItem, equipped: boolean, onEquip: () => void) => {
    const owned = wallet.owned.includes(item.id)
    if (owned) {
      return equipped ? (
        <button type="button" className="shop-buy is-equipped" disabled>
          EQUIPPED
        </button>
      ) : (
        <button type="button" className="shop-buy" onClick={onEquip}>
          EQUIP
        </button>
      )
    }
    const need = item.price - wallet.shards
    if (need > 0) {
      return (
        <button type="button" className="shop-buy is-need" disabled>
          {needLabel(need)}
        </button>
      )
    }
    return (
      <button
        type="button"
        className="shop-buy"
        onClick={() => {
          const r = buyItem(item.id)
          if (!r.ok) return
          onEquip()
          setToast(`BOUGHT ${item.name} · EQUIPPED`)
        }}
      >
        BUY <ShardCounter value={item.price} />
      </button>
    )
  }

  const equippedCrt = (skin: SkinId) => p.skin === skin
  const crtItems = SHOP_ITEMS.filter((i) => i.kind === 'crt')
  const heartItems = SHOP_ITEMS.filter((i) => i.kind === 'heart')

  return (
    <section className="screen screen-games screen-shop">
      <BackBar label="SHOP" backLabel="GAMES" onBack={() => navigate('games')} />
      <div className="shop-balance">
        <ShardCounter label />
        <p>
          FIND SHARDS IN PULSE
          <br />
          AND UNDERGRID. +{ECONOMY.dailyBonus} FOR A FULL DAY.
        </p>
      </div>
      <p className="shop-toast" role="status" aria-live="polite">
        {toast}
      </p>

      <p className="shop-section">// DECK COLORS</p>
      <ul className="shop-list">
        <Row
          swatch={<CrtSwatch skin="phosphor" />}
          name="PHOSPHOR GREEN"
          blurb="The original. Always yours."
          on={equippedCrt('phosphor')}
          button={
            equippedCrt('phosphor') ? (
              <button type="button" className="shop-buy is-equipped" disabled>
                EQUIPPED
              </button>
            ) : (
              <button type="button" className="shop-buy" onClick={() => setSkin('phosphor')}>
                EQUIP
              </button>
            )
          }
        />
        {crtItems.map((item) => (
          <Row
            key={item.id}
            swatch={<CrtSwatch skin={item.skin as SkinId} />}
            name={item.name}
            blurb={item.blurb}
            on={equippedCrt(item.skin as SkinId)}
            button={buyButton(item, equippedCrt(item.skin as SkinId), () => setSkin(item.skin as SkinId))}
          />
        ))}
        {SKINS.filter((s) => s.unlock && s.unlock !== 'shop').map((s) => {
          const open = p.unlocked.includes(s.unlock!)
          return (
            <Row
              key={s.id}
              swatch={<CrtSwatch skin={s.id} />}
              name={s.name}
              blurb={UNLOCKS.find((u) => u.id === s.unlock)?.text.replace(/ Select it below\.$/, '') ?? ''}
              on={equippedCrt(s.id)}
              button={
                !open ? (
                  <button type="button" className="shop-buy is-earned" disabled>
                    EARNED:
                    <br />
                    {EARNED_FROM[s.id] ?? 'IN THE WILD'}
                  </button>
                ) : equippedCrt(s.id) ? (
                  <button type="button" className="shop-buy is-equipped" disabled>
                    EQUIPPED
                  </button>
                ) : (
                  <button type="button" className="shop-buy" onClick={() => setSkin(s.id)}>
                    EQUIP
                  </button>
                )
              }
            />
          )
        })}
      </ul>

      <p className="shop-section">// PULSE HEARTS</p>
      <ul className="shop-list">
        <Row
          swatch={<HeartSwatch style="default" />}
          name="CIRCUIT HEART"
          blurb="The original wireframe heart."
          on={wallet.heart === 'default'}
          button={
            wallet.heart === 'default' ? (
              <button type="button" className="shop-buy is-equipped" disabled>
                EQUIPPED
              </button>
            ) : (
              <button type="button" className="shop-buy" onClick={() => equipHeart('default')}>
                EQUIP
              </button>
            )
          }
        />
        {heartItems.map((item) => (
          <Row
            key={item.id}
            swatch={<HeartSwatch style={item.skin as HeartStyle} />}
            name={item.name}
            blurb={item.blurb}
            on={wallet.heart === item.skin}
            button={buyButton(item, wallet.heart === item.skin, () => equipHeart(item.skin))}
          />
        ))}
      </ul>
      <p className="shop-note">
        COLORS RECOLOR THE WHOLE DECK, INCLUDING UNDERGRID AND PULSE. AMBER, ICE AND GHOST CAN&apos;T BE BOUGHT. THEY ARE EARNED.
      </p>
    </section>
  )
}
