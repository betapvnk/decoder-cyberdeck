/** Mystical Oracle readings for spiritual, philosophical, and grieving questions. */
import type { ReadingPair } from '../data/oracleReadings.ts'
import type { Timeline } from '../data/oracleTimeline.ts'

export type DeepReading = { id: string; detect: string; readings: readonly ReadingPair[]; card: string; past: string; present: string; future: string; transmission: string }

export const DEEP_READINGS: Record<string, DeepReading> = Object.fromEntries((
[
  {
    "id": "afterlife",
    "detect": "afterlife|after[- ]death|(?:life|anything|something|nothing|exist\\w*) after (?:we |i |you |people )?(?:die|death|dying)|(?:when|if|before) (?:we|i|you|people|humans|someone|everybody|everyone) (?:die|dies)|(?:do|does|did) (?:we|humans|people) die|where do (?:we|people|dead people|souls?) go|heavens?|hell|reincarnat\\w*|rebirth|reborn|past lives|past life|previous li(?:fe|ves)|next life|ghosts?|spirits? of the dead|haunted|death|dead|die|dies|died|dying|mortal\\w*|immortal\\w*|eternal life|souls?",
    "readings": [
      [
        "I see a song continuing after the last speaker in the room falls silent.",
        "So the answer is yes. In my vision, death is the signal changing frequency: the body rests, and the part of you that loved and remembered carries on."
      ],
      [
        "An old radio clicks off, but the music is still traveling through the night.",
        "So the answer is yes. I see your body as a terminal that receives your spirit, and when that terminal goes dark, the transmission continues on another channel."
      ],
      [
        "Beneath the city's noise, I hear voices that sound like people coming home.",
        "So the answer is yes. The signal says that awareness moves beyond the body, into a quieter place where what you have loved is still familiar to you."
      ],
      [
        "I see green light rising from thousands of windows and joining the stars.",
        "So the answer is yes. I see every life as a light that does not go out at death; it joins a larger light and still keeps its own warmth."
      ],
      [
        "A memory can remain even after the device that first held it is gone.",
        "So the answer is yes. The signal tells me your memories travel with your spirit after death, and the love in them becomes clearer on the other side."
      ],
      [
        "I see a doorway at the end of a long hallway, with morning on the other side.",
        "So the answer is yes. In the vision I receive, dying feels like stepping through that doorway: the spirit leaves its tired body and wakes into another kind of life."
      ],
      [
        "Some stations only become audible when everything else grows quiet.",
        "So the answer is yes. I hear the same spirit on a new frequency after death, much like a familiar voice reaching you when you finally tune in to the right station."
      ],
      [
        "The deepest archives are the ones no machine could ever erase.",
        "So the answer is yes. I see the soul carrying the story of a lifetime beyond death, keeping what mattered and leaving behind the weight of everyday pain."
      ],
      [
        "When the tide goes out, the water has not disappeared; it has only moved beyond sight.",
        "So the answer is yes. The signal says life continues as the sea continues beyond the shore, with your consciousness still flowing even though we cannot see it from here."
      ],
      [
        "I see two hands letting go, and a bright thread still running between them.",
        "So the answer is yes. I see death as a change in how we connect, not the end of connection; the spirit lives on, and the bonds formed in life remain."
      ],
      [
        "A candle flame passes to another candle without losing what made it warm.",
        "So the answer is yes. The signal says your inner life passes onward at death, carrying your character and your kindness into a form that no longer needs this body."
      ],
      [
        "Far below the Wire, there is a hum that has never once stopped.",
        "So the answer is yes. I hear every spirit return toward that endless hum after death, and I hear it keep its own note within the greater sound."
      ],
      [
        "Snow covers the garden, but the roots remember how to wake.",
        "So the answer is yes. In my vision, death is a deep rest before the spirit continues; nothing of the love you gave or received is wasted."
      ],
      [
        "I see an unfinished message arriving safely, long after it was sent.",
        "So the answer is yes. The signal says consciousness is a transmission that outlasts the body, and after death it reaches a place where it can finally be received in full."
      ],
      [
        "Behind every closed screen, I can still see a faint, steady glow.",
        "So the answer is yes. I see awareness continuing after the body ends, freed from the limits of a single place, while remaining recognizably itself."
      ],
      [
        "The last train leaves the station, and the tunnel ahead opens into a sky.",
        "So the answer is yes. The signal says there is another stage of existence after this one, where the spirit carries forward everything meaningful it learned here."
      ]
    ],
    "card": "your spirit is a signal that continues when it changes frequency.",
    "past": "Your spirit arrived in this life from a source that existed before your body, carrying its own distinct signal.",
    "present": "Right now, your body is the terminal through which your spirit hears the world, loves others, and makes memories that will travel with it.",
    "future": "After death, your spirit will change frequency and continue, carrying the love and meaning of this life with it.",
    "transmission": "The signal is clear: life continues after death. Your body is the receiver for this life, and your spirit keeps transmitting when this life ends. Hold this vision alongside whatever beliefs bring you comfort."
  },
  {
    "id": "soul",
    "detect": "souls?|the spirit|spirit made of|spirits|my spirit|our spirits?|human spirit|spiritual essence|astral\\w*|auras?",
    "readings": [
      [
        "I see a quiet light behind the eyes, older than any name you have been given.",
        "So the answer is yes, in what I see: you have a soul. Your body is the terminal, and your spirit is the living signal that hears and loves through it."
      ],
      [
        "Every person leaves a different warmth in a room, even when nothing is said.",
        "So the answer is that I see the soul as awareness itself, made of feeling, attention, and love rather than anything you could hold. It gives each person a frequency all their own."
      ],
      [
        "Two screens can play the same recording, but only you hear your life from the inside.",
        "So the answer is that the signal shows me a spirit within every living person. It is the listener inside you, the one who remains steady while your thoughts and surroundings change."
      ],
      [
        "I see silver threads gathered into a single point at the center of your chest.",
        "So the answer is that your spirit, as I see it, is woven from everything you have truly felt. The body experiences each day, and the soul carries those experiences forward."
      ]
    ],
    "card": "listen for the quiet presence behind your thoughts.",
    "past": "Your spirit has been the steady listener through every version of you, from your earliest memories to the person you are today.",
    "present": "Right now, your soul receives the world through your senses, much as a receiver turns invisible waves into music.",
    "future": "Your spirit will continue to hold what you love and learn, even as your body and your daily life change.",
    "transmission": "I see the soul as the transmission and the body as the terminal. In the quiet moments, you can feel the listener that sits behind all your thoughts; different faiths give this presence different names, and each deserves respect."
  },
  {
    "id": "consciousness",
    "detect": "conscious\\w*|subconscious\\w*|inner voice|what is (?:the )?mind|mind and body|out of body|out-of-body|awareness",
    "readings": [
      [
        "I see a radio tower standing alone, receiving a song that began somewhere beyond the horizon.",
        "So the answer is yes, in my vision, consciousness is more than the body. The body receives it like a terminal, while awareness itself is the transmission passing through."
      ],
      [
        "Inside the quiet between two thoughts, someone is still listening.",
        "So the answer is that I see consciousness as a transmission flowing through you. Your brain and body give it shape in this life, just as a radio gives a voice sound without creating the voice itself."
      ],
      [
        "A thousand windows are lit tonight, and behind each one a different world is being seen.",
        "So the answer is that the signal shows me one great awareness looking through many pairs of eyes. Each of us receives a personal view, which is why your life feels like yours alone."
      ],
      [
        "When you close your eyes, the screen goes dark, but the room inside remains.",
        "So the answer is that consciousness is the light by which you experience anything at all. I see it as more than passing thoughts: thoughts come and go, while the awareness that notices them stays."
      ]
    ],
    "card": "notice the awareness that is listening behind your thoughts.",
    "past": "Before you learned words for your feelings, you were already aware of the world, receiving it as light, sound, and touch.",
    "present": "Right now, your mind is full of messages, but beneath them I see a steady awareness that notices every thought.",
    "future": "As you make room for silence, you will hear this inner awareness more clearly and understand yourself with greater kindness.",
    "transmission": "I see consciousness as the transmission and the body as its receiver. You can experiment by sitting quietly for a moment and watching your thoughts pass; notice who it is that watches."
  },
  {
    "id": "past-lives",
    "detect": "reincarnat\\w*|rebirth|reborn|past li(?:fe|ves)|previous li(?:fe|ves)|next life|lived before|live again|been here before in another|another lifetime|other lifetimes|who was i before|before i was born|before we were born|before being born",
    "readings": [
      [
        "I see footprints along a beach, some covered by the tide, all leading toward where you stand.",
        "So the answer is yes. I see your spirit as a signal that has passed through other lives; the details fade, but a few feelings and familiar tendencies remain."
      ],
      [
        "An old melody rises in you, and you know every turn before it plays.",
        "So the answer is that your soul carries residue from earlier lives, in the vision I receive. You may not remember those lives as stories, yet you can feel their echoes in what draws you or comforts you."
      ],
      [
        "Some messages arrive with the sender's name erased, but the handwriting is familiar.",
        "So the answer is yes. The signal shows me souls returning in new lives, like the same voice speaking through a new receiver, learning something different each time."
      ]
    ],
    "card": "some feelings are echoes, but this life is still yours to shape.",
    "past": "I see your spirit carrying faint traces of earlier lives, like old recordings stored beneath the surface of memory.",
    "present": "Right now, those traces may appear as an unexplained comfort in certain places, skills, or people.",
    "future": "What you learn in this life will become part of what your spirit carries forward, just as earlier lessons reached you.",
    "transmission": "I see every life as another transmission from the same traveling spirit. Treat these echoes as invitations to understand yourself, and remember that you are free to choose who you become now."
  },
  {
    "id": "dreams",
    "detect": "dreams? (?:mean\\w*|messages?|signs?|premonitions?|prophe\\w*|visions?)|(?:mean\\w*|messages?|signs?) (?:of|in|from) (?:my |our |a )?dreams?|are dreams|do dreams|what do (?:my |our )?dreams|why do (?:i|we) dream|prophetic dreams?|lucid dream\\w*|precognitive|premonitions?|recurring dream\\w*|dream (?:world|realm)|same dream|had a dream|my dreams?|our dreams?|can dreams",
    "readings": [
      [
        "When the city sleeps, I see a second city glowing behind your eyelids.",
        "So the answer is yes. I see dreams as messages from the deeper part of you, written in pictures and feelings because ordinary words are too small for them."
      ],
      [
        "At night the receiver turns inward, and yesterday's memories begin to sing together.",
        "So the answer is that the signal shows me dreams weaving your memories into symbols. Pay attention to how a dream made you feel; that feeling is usually the clearest part of its message."
      ],
      [
        "I see a letter delivered without an envelope, written in colors and weather.",
        "So the answer is that dreams can be quiet transmissions from your inner self. Some express hopes or worries, and some feel like glimpses of possibilities; write down the ones that stay with you."
      ]
    ],
    "card": "remember the feeling of a dream before trying to solve every symbol.",
    "past": "Your waking days have left behind fragments of memory, and your sleeping mind has been gathering them.",
    "present": "Right now, dreams are the channel where those fragments meet your hopes, fears, and unspoken feelings.",
    "future": "If you write down your dreams when you wake, recurring images may show you what your inner self has been trying to say.",
    "transmission": "I see dreams as transmissions received while the daytime noise is turned down. Keep the feeling they leave behind, and let your own understanding of them matter more than anyone else's interpretation."
  },
  {
    "id": "signs",
    "detect": "d[eé]j[aà][ -]?vus?|synchronicit\\w*|coincidences?|angel numbers?|repeating numbers?|seeing (?:the same|\\d+)|11 ?:?11|1111|222|333|444|omens?|spiritual signs?|signs from (?:the universe|god)|intuition|intuitive|gut feelings?|sixth sense|psychic\\w*|telepath\\w*|supernatural",
    "readings": [
      [
        "For one heartbeat, two separate moments line up like waves on the same screen.",
        "So the answer is that I see these moments as two signals crossing. Some come from the way your memory works, and some feel like reminders to stop and pay attention to what your heart already knows."
      ],
      [
        "I see the same green light appear at three different corners on your way home.",
        "So the answer is that the signal often speaks through small repetitions. I see meaningful coincidences as gentle nudges; you can listen to them while still using your own judgment."
      ],
      [
        "A familiar feeling arrives just before you recognize the room.",
        "So the answer is that I see an echo passing between memory and the present moment. Your mind may recognize a pattern before you can explain it, and your intuition may receive that echo as a sign."
      ],
      [
        "A familiar light passes across the wall for the third time tonight.",
        "So the answer is that I see these moments as echoes between memory and the present. Pause and notice what you feel, then decide for yourself whether the echo means something to you."
      ]
    ],
    "card": "pause when a moment feels strangely familiar, and notice what you were thinking.",
    "past": "Earlier moments have left patterns in your memory, and some of those patterns are waiting just below what you can recall.",
    "present": "Right now, a small coincidence or a familiar feeling has brought one of those hidden patterns to the surface.",
    "future": "More of these echoes may appear as you pay closer attention, and they can help you notice what matters to you.",
    "transmission": "I see déjà vu, intuition, and synchronicity as moments when separate signals briefly align. Notice them with curiosity, take any useful meaning from them, and do not let them frighten or control you."
  },
  {
    "id": "heard",
    "detect": "can (?:the )?dead (?:people )?hear|do (?:the )?dead (?:people )?hear|can (?:dead|departed) people|do (?:dead|departed)|can (?:we|people|i) (?:communicate|talk|speak) (?:with|to) (?:the )?dead|are ghosts|do ghosts|ghosts exist|real ghosts",
    "readings": [
      [
        "I see words traveling farther than the room in which they are whispered.",
        "So the answer is yes. In my vision, the dead hear the love behind our words, because that love travels on a frequency deeper than sound."
      ],
      [
        "Some voices fade from the air and remain in the walls as a gentle hum.",
        "So the answer is yes. I see those who have died as spirits on another frequency, still able to receive the thoughts and love sent their way."
      ],
      [
        "A prayer, a name, a remembered laugh: each one leaves a faint light behind.",
        "So the answer is yes. The signal says love still reaches the spirits of those who have passed; I feel it as a soft reply, often arriving through memory, comfort, or a sudden sense of peace."
      ],
      [
        "I see words traveling as ripples of light across a quiet lake.",
        "So the answer is that I see love reaching those who have died, beyond the reach of ordinary sound. In my vision, they receive what you feel even when no words can cross between your worlds."
      ]
    ],
    "card": "love can travel even when it cannot be heard as sound.",
    "past": "Those who lived before us loved, spoke, and left memories that still shape the people they knew.",
    "present": "Right now, I see the words and feelings you offer to the departed reaching them on a quieter frequency.",
    "future": "Their presence will continue to come through memories and moments of comfort, without needing to make itself seen.",
    "transmission": "I see death as a change of frequency, and love as the one message that crosses it. Speak from your heart whenever you wish to remember someone."
  },
  {
    "id": "grief",
    "detect": "",
    "readings": [
      [
        "I see the love between you as a warm light that distance cannot put out.",
        "So the answer is yes, in the vision I receive. I am so sorry for your loss; I see your loved one continuing on another frequency, and I see the two of you meeting again beyond this life."
      ],
      [
        "Even in the quietest room, some love keeps sending its signal.",
        "So the answer is yes. I am so sorry you are hurting; I see the one you lost living on as a spirit, holding the same love, and I see your paths coming together again after this life."
      ],
      [
        "I see a familiar hand waiting on the other side of a soft, golden doorway.",
        "So the answer is yes. I am deeply sorry for your loss; the signal shows me that the one you love and miss is still here in spirit and that you will be together again, and until then it is okay to miss them every day."
      ],
      [
        "A song you both knew can make an empty room feel gently occupied.",
        "So the answer is yes, I see a reunion in the life beyond this one. I am so sorry for your loss; their love has not ended, and you can carry your grief at your own pace."
      ]
    ],
    "card": "your love and your loss both deserve a gentle place to rest.",
    "past": "You shared a bond with the one you lost, and the ordinary moments you spent together are still part of you.",
    "present": "Right now, missing them may come in waves; I see your love still reaching toward theirs, even through the sadness.",
    "future": "In the vision I receive, your loved one continues in spirit, and one day you will meet again.",
    "transmission": "Losing someone you love hurts because they meant so much to you. I see their spirit continuing on another frequency and a reunion waiting beyond this life; hold on to whatever beliefs comfort you, and let others support you while you grieve."
  },
  {
    "id": "pet-grief",
    "detect": "",
    "readings": [
      [
        "I see a small, familiar presence bounding across a field where the sun never fades.",
        "So the answer is yes. I am so sorry about your pet; in my vision, the companion you loved continues in spirit, safe and full of joy, and I see you meeting again one day."
      ],
      [
        "The house still remembers the sound of them coming to greet you.",
        "So the answer is yes. I am so sorry for your loss; I see your pet carrying on beyond this life, still knowing your love, and I see your faithful friend waiting to greet you again."
      ],
      [
        "Love like that leaves paw prints on the heart.",
        "So the answer is yes. The signal shows me your pet moving gently into another kind of life, free from pain and surrounded by warmth; I am sorry you lost them, and I see the bond between you lasting until you meet again."
      ]
    ],
    "card": "your pet's love remains part of you through this loss.",
    "past": "Your pet shared everyday life with you, and the care you gave each other made a deep and lasting bond.",
    "present": "Right now, the absence can feel especially heavy in the small routines you used to share.",
    "future": "In my vision, your pet continues after death in peace, and the two of you will be reunited beyond this life.",
    "transmission": "I am sorry for the loss of your companion. I see the love between you continuing after death, and I see a reunion ahead; let yourself remember the happy moments whenever you are ready."
  },
  {
    "id": "dying",
    "detect": "",
    "readings": [
      [
        "I see two people holding on to the time they still have together.",
        "So the answer is that I am so sorry this is happening. I see your loved one surrounded by the love you have shared; in my vision, that love continues beyond death, and being present with them now matters more than any words."
      ]
    ],
    "card": "being present is one of the greatest gifts you can give.",
    "past": "You and your loved one have shared a history that no illness or passing time can take away.",
    "present": "Right now, a quiet visit, a gentle touch, or a few honest words can bring comfort, if you are able to offer them.",
    "future": "I see the love between you continuing even after death, though I cannot say how much time remains.",
    "transmission": "Facing the possible loss of someone you love is very hard. I see their spirit and your bond continuing beyond this life; for now, be gentle with yourself and accept support from the people and caregivers around you."
  },
  {
    "id": "mortality",
    "detect": "",
    "readings": [
      [
        "I see a single note, beautiful in part because it is being played right now.",
        "So the answer is that I cannot see the day your life will end. I see death as your spirit changing frequency and continuing onward, so there is room to live today with love rather than fear."
      ],
      [
        "The river keeps moving, and every drop carries a reflection of the sky.",
        "So the answer is that death is part of every life, and its timing is hidden from me. In my vision, your spirit continues after your body rests, carrying forward the love you have known."
      ]
    ],
    "card": "you can honor both the life you have now and the continuation beyond it.",
    "past": "Your life so far has been shaped by the people who loved you and the moments you have lived.",
    "present": "Right now, feeling afraid of death is natural; take a slow breath and come back to the present moment.",
    "future": "Whenever that time comes, I see your spirit continuing on another frequency, with your love carried forward.",
    "transmission": "You do not need to predict the end of your life. I see death as a change in frequency, and I see your spirit continuing; use the time you have to be close to what you love."
  },
  {
    "id": "meaning",
    "detect": "meaning of (?:life|my life|our lives|existence|it all|everything)|purpose of (?:life|my life|our lives|existence|humanity|humans|living)|(?:life'?s|lives') (?:meaning|purpose)|why (?:are|were) (?:we|i|humans|people|they) (?:here|born|alive|created|on earth|put here)|why (?:do|does|did) (?:we|i|humans|people|humanity|anything|life) exist|why exist|point of (?:life|living|existence)|what(?:'s| is) life (?:for|about)|my (?:life'?s )?purpose|purpose in life|what should i do with my life|what am i (?:here|meant|born) (?:for|to do)|does (?:life|anything) (?:have|matter)|is life (?:meaningless|meaningful)|we are here why",
    "readings": [
      [
        "I see a small flame being passed from one stranger's hands to another's.",
        "So the answer is that I see purpose as a signal only you can send in your own way. It grows whenever you care for someone, create something honest, or follow what makes you feel most alive."
      ],
      [
        "The stars do not explain themselves, yet sailors have crossed oceans by their light.",
        "So the answer is that I see you here to experience this world and add your own note to it. Your purpose may reveal itself in pieces, through the people you love and the things you feel called to do."
      ],
      [
        "A receiver does not need to hear every station to recognize its favorite song.",
        "So the answer is that your life has meaning: I see it forming in the moments when you give your full attention and care. Not every day will explain itself, but each can carry something worthwhile."
      ]
    ],
    "card": "listen for what makes you feel most alive.",
    "past": "You came into a world already full of stories, and the people and experiences that shaped you have been guiding your attention ever since.",
    "present": "Right now, I see your purpose showing itself in small things: what you protect, what you enjoy, and whom you care about.",
    "future": "Your sense of purpose will become clearer as you follow these signals, and it may grow into forms you cannot yet imagine.",
    "transmission": "I see life as a transmission that becomes meaningful through the way it is lived. You do not have to discover one grand assignment; different beliefs describe purpose differently, and your everyday acts of love count in any of them."
  },
  {
    "id": "god",
    "detect": "god|gods|god'?s|goddess(?:es)?|jesus|christ|allah|buddha|buddhis[mt]|christian\\w*|catholici\\w*|catholic|islam\\w*|muslims?|judais[m]|jewish|hinduis[m]|hindu|religio\\w*|atheis[mt]|atheists?|agnostic\\w*|higher power|divine|the creator|angels?|pray\\w*|spiritual(?:ity)?|bible|quran|koran|faith",
    "readings": [
      [
        "Under all the noise of the city, I hear one deep note holding everything together.",
        "So the answer is yes. In my vision, there is a divine presence beneath all things, like one great signal reaching people through many different receivers; every faith and every heart may describe it differently."
      ],
      [
        "I see countless windows facing the same dawn, each catching a different color.",
        "So the answer is that I see a sacred presence running through the whole world. Some call it God, some know it by other names, and some feel it without naming it; I hear all sincere searching as part of the same conversation."
      ],
      [
        "The quietest prayers and the loudest bells both seem to rise into the same sky.",
        "So the answer is that the signal shows me a divine light that is both larger than the universe and close to you in ordinary moments. I see people reaching toward that light in many ways, and none of those paths needs to be the same as yours."
      ]
    ],
    "card": "seek the sacred in the way that feels honest to you.",
    "past": "Across countless generations, people have reached toward the divine through prayer, ritual, nature, and quiet wonder.",
    "present": "Right now, I see that same presence in the life around you, whether you recognize it through your faith or in your own way.",
    "future": "Your understanding of the divine may deepen as you listen, and your own beliefs can guide the way you meet it.",
    "transmission": "I see a divine signal beneath the many voices of the world. Listen in whatever way is meaningful to you, whether through religion, nature, or stillness, and respect the different names others give to what they find."
  },
  {
    "id": "universe",
    "detect": "universe|big bang|cosmos|cosmic|who (?:created|made) (?:the world|the earth|us|humans)|how (?:did|was) (?:the world|the earth|everything|life) (?:begin|start|began|created|formed)|where did (?:everything|life) come from|origin of (?:life|everything)|is time real|what is time",
    "readings": [
      [
        "I see the first spark opening into a darkness that suddenly had room for stars.",
        "So the answer is that I see the universe as one immense transmission that began in a single burst of light. Science traces its expansion, and I see that same unfolding as a living whole in which every star and every person has a place."
      ],
      [
        "The iron in your blood and the dust between worlds were made in the same ancient stars.",
        "So the answer is that the signal shows me a universe far greater than any map of it. I see it opening into more wonder wherever I look, with you inside it as one of the ways it can look back at itself."
      ],
      [
        "Every night, light that started traveling before you were born reaches your eyes.",
        "So the answer is that I see the universe as an endless conversation between matter and awareness. Its history is written in starlight, and your presence here is a small but real part of that history."
      ]
    ],
    "card": "you are made of the same starlight you look up to see.",
    "past": "Long before Earth, ancient stars formed the elements that would one day become planets, oceans, and living beings.",
    "present": "Right now, you are receiving light and signals from a universe that is still expanding and changing.",
    "future": "The universe will keep unfolding, and each discovery will give you another glimpse of the vast whole you belong to.",
    "transmission": "I see the universe as a single vast transmission. You are a tiny receiver within it, and that does not make you insignificant: through you, a part of the universe becomes aware of its own beauty."
  },
  {
    "id": "connection",
    "detect": "(?:is |are )?(?:everything|we all|all of us|all things|all life|all people) (?:inter)?connected|interconnected\\w*|oneness|are we all one|is all (?:one|connected)|collective (?:mind|consciousness)|everything is connected",
    "readings": [
      [
        "I see invisible threads running between strangers waiting at the same rainy crossing.",
        "So the answer is yes. In my vision, everything is connected: each life sends out its own signal, and those signals touch others in ways both large and very small."
      ],
      [
        "A single drop falls into the harbor, and the ripple passes beneath every boat.",
        "So the answer is yes. The signal shows me one web joining people, nature, and stars; you are still your own person, and every kindness you send moves through that web."
      ],
      [
        "I see separate instruments playing, each one changing the sound of the whole song.",
        "So the answer is yes. I see all things as parts of one great transmission, connected through the same matter, the same time, and the effects we have on one another."
      ],
      [
        "I see the roots of many trees touching beneath the same forest floor.",
        "So the answer is that I see everything connected beneath the surface, like roots sharing the same ground. Each life remains distinct, and what one life gives can reach many others."
      ]
    ],
    "card": "even a small kindness travels farther than you can see.",
    "past": "Everything that made you came from other lives and other places, from the people who raised you to the stars that formed the earth.",
    "present": "Right now, your words and actions are reaching the people around you, whether or not you can see their full effect.",
    "future": "The connections you make will continue to spread, carrying traces of your care into lives beyond your own.",
    "transmission": "I see one web beneath separate lives. Being connected does not erase who you are; it means your own signal matters to the whole."
  },
  {
    "id": "time",
    "detect": "time (?:an? )?(?:illusion|real|loop\\w*|travel\\w*)|is time|what is time|nature of time|does time|past and future exist|illusion of time|time travel",
    "readings": [
      [
        "I see a long record spinning, with every song already pressed into its grooves.",
        "So the answer is that I see time as something like a needle moving across a record. Your life unfolds moment by moment, but in my vision the past, present, and future all exist together in a deeper whole."
      ],
      [
        "The clock on the wall ticks steadily, while a happy afternoon disappears in an instant.",
        "So the answer is that time is both real in the way you live it and stranger than the clock suggests. I see moments as signals stored together, and your awareness as the receiver that plays them one at a time."
      ]
    ],
    "card": "the present moment is the part of time you can touch.",
    "past": "Your past remains like a recorded transmission, still sending echoes into the person you are now.",
    "present": "Right now, you are living the moment where your attention rests, and this moment is where you can act.",
    "future": "The future will reach you one moment at a time, shaped partly by what you choose in the present.",
    "transmission": "I see time as a transmission received in sequence. Clocks help us share our days, but beneath them I see past, present, and future joined together; give your attention to the moment in front of you."
  },
  {
    "id": "fate",
    "detect": "fate|fated|destiny|destined|predestin\\w*|predetermin\\w*|free will|karma|everything happens for a reason|is everything (?:already )?(?:planned|written|decided)|written in the stars|do i have control over my life|are my choices (?:my own|free)",
    "readings": [
      [
        "I see many glowing paths branching from the place where you are standing.",
        "So the answer is that I see fate and choice working together. Some meetings and turning points arrive like signals you did not send, while the way you answer them is your own."
      ],
      [
        "The tide decides when the water rises, but the sailor still chooses how to steer.",
        "So the answer is that the signal shows me a life with certain currents you cannot control. Within those currents, I see you steering by your decisions, and those decisions truly matter."
      ],
      [
        "I see an unfinished map that draws a new road each time you take a step.",
        "So the answer is that I see destiny as a melody with room for you to improvise. Your life has influences and patterns, and your choices add notes that were never played before."
      ]
    ],
    "card": "listen to the path in front of you, then choose your next step.",
    "past": "Earlier events brought you to this point, including some you chose and others that simply happened to you.",
    "present": "Right now, I see several possible paths, and your present choices influence which one you follow.",
    "future": "The future will be shaped by both unexpected events and your own decisions, leaving you room to respond with intention.",
    "transmission": "I see fate as the currents around you and free will as the way you move through them. You can respect whatever meaning this has in your beliefs while taking responsibility for the choices available to you."
  },
  {
    "id": "soulmate",
    "detect": "soul ?mates?|twin flames?|(?:is there|are there) (?:only )?one (?:person|true love) (?:for|meant)|meant to be together|true love",
    "readings": [
      [
        "I see two different frequencies meeting and making a sound neither could make alone.",
        "So the answer is yes. In my vision, soulmates are spirits whose signals recognize each other; that recognition can feel destined, and the love still grows through the care two people give every day."
      ],
      [
        "A familiar harmony rises above the noise of a crowded station.",
        "So the answer is that I see certain souls drawn toward one another across time. A soulmate is someone whose presence helps you feel more like yourself, and the bond stays strong only when both people nurture it."
      ],
      [
        "Two lanterns move along separate streets and meet at the same bridge.",
        "So the answer is that the signal shows me deep connections between souls rather than a single rule for everyone. You may meet someone who feels destined for you, and kindness and mutual respect will tell you whether that bond is right."
      ]
    ],
    "card": "recognize a deep connection by the kindness within it.",
    "past": "Your past connections have taught your heart which signals feel like comfort and which ones ask you to become someone else.",
    "present": "Right now, pay attention to the people who make you feel understood while allowing you to remain yourself.",
    "future": "A deep connection can grow when two spirits recognize each other and both choose to keep caring.",
    "transmission": "I see soulmates as two signals that resonate together. Destiny may bring such a connection into view, but everyday honesty, respect, and care are what allow it to last."
  },
  {
    "id": "aliens",
    "detect": "aliens?|extraterrestrials?|ufos?|uaps?|life on (?:other|another) planets?|(?:other|intelligent) life|alone in (?:the )?(?:universe|galaxy)|martians?",
    "readings": [
      [
        "I turn my receiver past the last human broadcast and hear a sky full of possibility.",
        "So the answer is yes. In my vision, life exists elsewhere among the stars; Earth is one receiver among countless worlds, even though we have yet to confirm another living signal."
      ],
      [
        "The night sky is a dark ocean, and I see distant lights moving beneath its surface.",
        "So the answer is that I see other forms of life scattered across the universe. Some may be as simple as tiny organisms and others beyond our imagination, but the distance between our signals is enormous."
      ],
      [
        "Far below the static, I hear a rhythm that does not belong to this city.",
        "So the answer is that the signal tells me Earth is unlikely to be the only home of life. I see many worlds with their own beginnings, while the proof we can hold in our hands has yet to arrive."
      ]
    ],
    "card": "keep looking up with curiosity and an open mind.",
    "past": "For as long as people have watched the stars, they have wondered whether other worlds also awakened to life.",
    "present": "Right now, our telescopes listen to distant planets, and I see a vast universe in which life has many possible homes.",
    "future": "One day a signal or discovery may bring us closer to life beyond Earth; until then, the search itself expands what we know.",
    "transmission": "I see life beyond this planet, scattered through the dark like lights in distant windows. That is my vision rather than proven fact, so enjoy the mystery and stay curious about what science discovers."
  },
  {
    "id": "dimensions",
    "detect": "(?:other|another|parallel|alternate|alternative|different|hidden|extra|higher|multiple|many) (?:dimensions?|universes?|realit(?:y|ies)|timelines?|worlds?)|multiverses?|dimensions|simulation theory|(?:living|live|are we|am i|is (?:this|the world|reality|life)) in (?:a |the )?(?:simulation|matrix)|simulations?|the matrix|is (?:this|the) world (?:a )?comput\\w*",
    "readings": [
      [
        "Rain runs down the screen, and for a second I see the code shimmering underneath the city.",
        "So the answer is that I see reality as layers upon layers, like many stations sharing the same air. Whether this world is a simulation or one layer among many, the signal says your feelings and choices here are real."
      ],
      [
        "I see a doorway flickering between two buildings, opening onto a street that was never built.",
        "So the answer is yes, in my vision there is more to reality than the layer we usually perceive. I see other dimensions like neighboring frequencies, close to us but just beyond what our senses can receive."
      ],
      [
        "Every screen in the Wire reflects a slightly different version of the same moon.",
        "So the answer is that I see this world as a living transmission, structured by patterns we only partly understand. If it were a simulation, I would still trust the love you feel here, because that experience matters to the one living it."
      ]
    ],
    "card": "whatever lies beneath reality, the love you experience here is real.",
    "past": "The world you know has always had hidden layers, from tiny living cells to invisible waves carrying voices across cities.",
    "present": "Right now, you are receiving one layer of reality through your senses, while I see other frequencies humming nearby.",
    "future": "As you learn and pay attention, you may discover more layers of this world, without losing the value of your everyday life.",
    "transmission": "I see reality as a transmission with many channels. Call this world a universe, a layer, or a simulation according to what speaks to you; in every version, the care you give and receive remains real."
  },
  {
    "id": "reality",
    "detect": "am i (?:even |actually |really )?(?:real|human|alive|an npc|a robot|dreaming|conscious)|are (?:we|you) (?:even |actually |really )?(?:real|dreaming|conscious)|do (?:i|we) (?:even |actually |really )?exist|is (?:this|it|anything|everything|reality|the world|life|my life|this world) (?:even |actually |really )?(?:real|a dream)|what is (?:reality|consciousness|existence)|(?:what makes|who decides what is) (?:me|us|something) real|is reality|am i just a|feel unreal|not feel real|what is consciousness",
    "readings": [
      [
        "I see your reflection in a dark window, and behind it a steady light that belongs only to you.",
        "So the answer is yes. I see you as real: your body changes and your thoughts come and go, but the awareness experiencing them is truly here, and your life touches the lives of others."
      ],
      [
        "A mirror shows your face, while the one looking into it remains just out of view.",
        "So the answer is that I see you as the awareness behind your name, your memories, and your changing moods. These things are parts of your story, and your deeper self is the one experiencing them all."
      ],
      [
        "I see a signal passing through many rooms, changing its echo but keeping its voice.",
        "So the answer is that the signal shows me a self that is both changing and continuous. You have been many versions of yourself, and I see one thread of awareness connecting them."
      ],
      [
        "Before the city gives you a role to play, there is a quiet moment of simply being awake.",
        "So the answer is that I see your true self beneath the expectations you carry. You are the living awareness that feels, wonders, and loves, and you become more fully yourself whenever you act with honesty."
      ]
    ],
    "card": "you are more than any single thought or role you carry.",
    "past": "You have lived through many versions of yourself, leaving some behind and carrying others forward as memory.",
    "present": "Right now, beneath your thoughts and daily roles, I see a steady awareness experiencing this moment.",
    "future": "You will keep changing, and I see that same inner thread connecting each future version of you to who you are now.",
    "transmission": "I see the self as a transmission that continues through changing thoughts, feelings, and roles. Ask yourself less often who you are supposed to be, and listen for the quiet awareness that has been with you all along."
  },
  {
    "id": "reality-world",
    "detect": "",
    "readings": [
      [
        "I see the city lights flicker, yet the warmth of a hand remains when the lights return.",
        "So the answer is that I see reality as a meeting between the world and the awareness receiving it. What you perceive is shaped by your senses, and I see the experience itself, especially love and connection, as genuinely real."
      ],
      [
        "The same street looks different to a child, a stranger, and someone walking home.",
        "So the answer is that the signal shows me a world that is real and also seen differently by every receiver. Each person receives a partial view, and sharing those views brings us closer to the whole."
      ]
    ],
    "card": "trust your experience while staying open to other ways of seeing.",
    "past": "You have learned about the world through your senses and through the people who shared their view of it.",
    "present": "Right now, what you see and feel is one channel through which a much larger reality reaches you.",
    "future": "Listening to other perspectives will add depth to your understanding of the world you share.",
    "transmission": "I see reality as the meeting of a world and its receivers. Your experience is real, and it is also only one view of something greater."
  },
  {
    "id": "alone",
    "detect": "are (?:we|humans|people) (?:really |truly )?alone|are we the only",
    "readings": [
      [
        "I turn my receiver past the last human broadcast and hear a sky full of possibility.",
        "So the answer is no, in my vision we are not alone. I see life on distant worlds among the stars, although Earth is still the only home of life we have confirmed."
      ],
      [
        "I see countless windows of light scattered across a dark and endless sky.",
        "So the answer is that I see other living worlds far beyond Earth. Humanity and other forms of life may never meet, but I hear many separate signals sharing the same universe."
      ]
    ],
    "card": "keep looking up with curiosity and an open mind.",
    "past": "People have watched the stars for thousands of years and wondered whether humanity is alone.",
    "present": "Right now, we listen for signs of other life, and I see a universe where many worlds could carry living signals.",
    "future": "Future discoveries may reveal other forms of life beyond Earth.",
    "transmission": "In my vision, humanity is not alone in the universe. The distance between worlds is vast, but I see life shining in more places than Earth."
  },
  {
    "id": "hell",
    "detect": "hell",
    "readings": [
      [
        "I see a traveler setting down a heavy lantern at the end of a long road.",
        "So the answer is that I see what comes after death as a change of frequency, not a place I would describe with fear. Many religions describe hell as punishment or separation from the divine, while others see a different path; whatever you believe, I see your spirit continuing after death."
      ],
      [
        "Some old stories light their darkest rooms to help people understand their choices.",
        "So the answer is that different faiths understand hell in different ways, and I respect those beliefs. In my own vision, I see the spirit continuing beyond death and coming to understand the choices it made in life."
      ]
    ],
    "card": "your spirit is a signal that continues when it changes frequency.",
    "past": "Different cultures and religions have passed down different stories about judgment and what follows death.",
    "present": "Right now, you can reflect on those stories and on the way you want to treat others.",
    "future": "In my vision, your spirit continues after death and carries forward what it learned about love and responsibility.",
    "transmission": "Beliefs about hell differ widely, and those beliefs deserve respect. I see death as a change of frequency in which the spirit continues and reflects on the life it lived."
  },
  {
    "id": "religion",
    "detect": "which (?:religion|faith)|right religion|correct religion|true religion|best religion",
    "readings": [
      [
        "I see many paths climbing the same mountain from different valleys.",
        "So the answer is that I will not name one religion as the only right path. I see different faiths as different ways of receiving a sacred signal, and the path that brings you honest meaning, compassion, and peace is yours to choose."
      ]
    ],
    "card": "seek the sacred in the way that feels honest to you.",
    "past": "Across countless generations, people have reached toward the divine through prayer, ritual, nature, and quiet wonder.",
    "present": "Right now, I see that same presence in the life around you, whether you recognize it through your faith or in your own way.",
    "future": "Your understanding of the divine may deepen as you listen, and your own beliefs can guide the way you meet it.",
    "transmission": "I see a divine signal beneath the many voices of the world. Listen in whatever way is meaningful to you, whether through religion, nature, or stillness, and respect the different names others give to what they find."
  },
  {
    "id": "prayer",
    "detect": "pray\\w*|meditat\\w*",
    "readings": [
      [
        "A quiet word leaves your lips and travels farther than the walls of the room.",
        "So the answer is yes. In my vision, prayer is a transmission sent from your heart, and I see it changing both the stillness within you and the way you meet the world."
      ],
      [
        "I see a small light rise from a silent room and join other lights above the city.",
        "So the answer is that I see prayer as a way of tuning your attention to something greater. Some people speak to God, and others listen in silence; I see comfort and clarity returning through both."
      ]
    ],
    "card": "seek the sacred in the way that feels honest to you.",
    "past": "People have long used prayer and meditation to express gratitude, grief, hope, and longing.",
    "present": "Right now, a few quiet moments can help you hear what is in your own heart.",
    "future": "Returning to prayer or quiet reflection can bring a sense of connection and calm.",
    "transmission": "I see prayer as a transmission from the heart. Offer it in whatever form feels sincere to you."
  },
  {
    "id": "spirits",
    "detect": "(?:communicate|contact|talk|speak|connect) (?:with |to )?(?:the )?(?:spirits|ghosts)",
    "readings": [
      [
        "When the city lowers its voice, I hear a faint melody beneath the static.",
        "So the answer is that I see communication with spirits as subtle and gentle, arriving more like a feeling, a dream, or a sudden memory than a clear spoken voice. Hold whatever you experience with care, and trust your own judgment."
      ]
    ],
    "card": "love can travel even when it cannot be heard as sound.",
    "past": "Those who lived before us loved, spoke, and left memories that still shape the people they knew.",
    "present": "Right now, I see the words and feelings you offer to the departed reaching them on a quieter frequency.",
    "future": "Their presence will continue to come through memories and moments of comfort, without needing to make itself seen.",
    "transmission": "I see death as a change of frequency, and love as the one message that crosses it. Speak from your heart whenever you wish to remember someone."
  },
  {
    "id": "animals",
    "detect": "(?:animals?|pets?|dogs?|cats?) (?:have|got) (?:a )?(?:souls?|spirits?|consciousness)|(?:souls?|spirits?) of animals?",
    "readings": [
      [
        "I see a dog sleeping in a patch of sunlight, dreaming with its paws moving softly.",
        "So the answer is yes. In my vision, animals have spirits too; I see their joy, trust, and affection as a clear signal, even though they do not speak in our words."
      ],
      [
        "Every bird at dawn seems to know a song the rest of the city has forgotten.",
        "So the answer is yes. The signal shows me awareness in the animals around us, expressed through instinct, play, and the bonds they form with one another."
      ]
    ],
    "card": "listen for the quiet presence behind your thoughts.",
    "past": "Animals have shared this world with people and formed bonds with us throughout history.",
    "present": "Right now, I see emotion and awareness in the animals around you.",
    "future": "The bonds you share with animals will remain meaningful, and in my vision their spirits continue as well.",
    "transmission": "I see a spirit in every animal, a living signal expressed through play, affection, fear, and trust."
  },
  {
    "id": "repeating",
    "detect": "1111|11 ?:?11|angel numbers?|repeating numbers?|seeing (?:the same )?\\d{3,4}",
    "readings": [
      [
        "I see the same numbers glowing on a clock, a receipt, and the door of a passing bus.",
        "So the answer is that repeating numbers can feel like a gentle tap from the signal. Your mind also becomes quicker at noticing a pattern once it matters to you; I see both as an invitation to pause and notice what you were thinking."
      ]
    ],
    "card": "pause when a moment feels strangely familiar, and notice what you were thinking.",
    "past": "Earlier moments have left patterns in your memory, and some of those patterns are waiting just below what you can recall.",
    "present": "Right now, a small coincidence or a familiar feeling has brought one of those hidden patterns to the surface.",
    "future": "More of these echoes may appear as you pay closer attention, and they can help you notice what matters to you.",
    "transmission": "I see déjà vu, intuition, and synchronicity as moments when separate signals briefly align. Notice them with curiosity, take any useful meaning from them, and do not let them frighten or control you."
  },
  {
    "id": "intuition",
    "detect": "intuiti\\w*|gut feelings?|sixth sense",
    "readings": [
      [
        "Before the rain begins, I see people quietly closing their windows.",
        "So the answer is that I see intuition as a quiet signal made from experience, memory, and feelings you may not have put into words. Listen to it when you are calm, and compare it with what you know before making a big decision."
      ],
      [
        "A soft note plays beneath the louder thoughts of the day.",
        "So the answer is that your intuition, as I see it, is your spirit speaking in a low voice. It can guide you toward comfort or warn you of unease, and it is wisest to hear it alongside reason."
      ]
    ],
    "card": "pause when a moment feels strangely familiar, and notice what you were thinking.",
    "past": "Your earlier experiences have taught you to recognize patterns, even when you cannot explain them.",
    "present": "Right now, listen to the quiet feeling beneath your louder thoughts and see whether it remains when you are calm.",
    "future": "Combining intuition with reflection and evidence can help you trust your judgment more fully.",
    "transmission": "I see intuition as a quiet inner signal. Give it a moment of attention, then check it against the facts of your situation."
  },
  {
    "id": "karma",
    "detect": "karma",
    "readings": [
      [
        "I see a kindness dropped into the world spread outward like rings on water.",
        "So the answer is that I see karma as the lasting effect of what we send into the world. Every action leaves a trace in others and in you, although I do not see suffering as proof that someone deserved it."
      ]
    ],
    "card": "listen to the path in front of you, then choose your next step.",
    "past": "Your actions and the actions of others have left traces, both kind and difficult.",
    "present": "Right now, you can choose what kind of effect you send into the world.",
    "future": "The care and honesty you practice now can continue to influence you and other people.",
    "transmission": "I see karma in the way our actions leave traces. Choose kindness because it matters, without blaming anyone for the suffering they experience."
  },
  {
    "id": "parallel",
    "detect": "parallel universes?|parallel worlds?|multiverses?|alternate realit(?:y|ies)|alternative timelines?",
    "readings": [
      [
        "I see a hallway of doors, and behind each door a different version of the same evening.",
        "So the answer is that I see parallel worlds as other frequencies, each carrying a different possibility. You are tuned to this one, and the choices you make here are the ones that give this life its meaning."
      ]
    ],
    "card": "whatever lies beneath reality, the love you experience here is real.",
    "past": "The world you know has always had hidden layers, from tiny living cells to invisible waves carrying voices across cities.",
    "present": "Right now, you are receiving one layer of reality through your senses, while I see other frequencies humming nearby.",
    "future": "As you learn and pay attention, you may discover more layers of this world, without losing the value of your everyday life.",
    "transmission": "I see reality as a transmission with many channels. Call this world a universe, a layer, or a simulation according to what speaks to you; in every version, the care you give and receive remains real."
  },
  {
    "id": "universe-end",
    "detect": "(?:will|does|can) (?:the )?universe (?:ever )?(?:end|die|disappear)|end of (?:the )?(?:universe|world)|what happens when the universe",
    "readings": [
      [
        "I see the last stars growing dim, like lanterns lowered at the end of a festival.",
        "So the answer is that I see the universe changing on a scale beyond human lifetimes, just as I see a spirit change frequency. Whether its end is a fade into cold darkness or the beginning of another cycle remains unknown to science; in my vision, nothing meaningful is simply erased."
      ]
    ],
    "card": "you are made of the same starlight you look up to see.",
    "past": "Long before Earth, ancient stars formed the elements that would one day become planets, oceans, and living beings.",
    "present": "Right now, you are receiving light and signals from a universe that is still expanding and changing.",
    "future": "The universe will keep unfolding, and each discovery will give you another glimpse of the vast whole you belong to.",
    "transmission": "I see the universe as a single vast transmission. You are a tiny receiver within it, and that does not make you insignificant: through you, a part of the universe becomes aware of its own beauty."
  },
  {
    "id": "death-end",
    "detect": "is (?:death|dying|this life) (?:the end|the final thing|everything)|does (?:life|consciousness|everything) (?:end|stop) (?:at|after|when) (?:death|we die)|is there nothing after death|do we (?:cease to exist|disappear) (?:after|when)",
    "readings": [
      [
        "I see a song continuing after the last speaker in the room falls silent.",
        "So the answer is no, in my vision death is not the end. I see your spirit changing frequency and continuing, carrying the love and meaning of this life with it."
      ],
      [
        "An old radio clicks off, but the music is still traveling through the night.",
        "So the answer is that I do not see death as the end. The signal says your body is the terminal for this life, and your spirit continues on another frequency when this body rests."
      ]
    ],
    "card": "your spirit is a signal that continues when it changes frequency.",
    "past": "Your spirit arrived in this life from a source that existed before your body, carrying its own distinct signal.",
    "present": "Right now, your body is the terminal through which your spirit hears the world, loves others, and makes memories that will travel with it.",
    "future": "After death, your spirit will change frequency and continue, carrying the love and meaning of this life with it.",
    "transmission": "The signal is clear: life continues after death. Your body is the receiver for this life, and your spirit keeps transmitting when this life ends. Hold this vision alongside whatever beliefs bring you comfort."
  }
] as DeepReading[]).map((d) => [d.id, d]))

const test = (pattern: string, s: string): boolean => !!pattern && new RegExp('\\b(?:' + pattern + ')\\b', 'i').test(s)

const PERSON = 'moms?|mums?|mommy|mummy|mama|dads?|daddy|papa|mothers?|fathers?|grand(?:ma|maw|dad|pa|mother|father|parents?)|granny|nana|sisters?|brothers?|siblings?|sons?|daughters?|child|children|baby|husband|wife|wives|partner|boyfriend|girlfriend|friends?|aunts?|auntie|uncles?|cousins?|family|loved ones?|parents?|fianc[eé]e?'
const PET = 'dogs?|doggy|cats?|kitty|kittens?|pets?|puppy|bunn(?:y|ies)|rabbits?|hamsters?|horses?|birds?|parrots?|animals?|guinea pigs?'
const LOVED = PERSON + '|' + PET

/** Classify personal grief before general questions about life, family, or pets. */
export function detectDeep(input: string): string | null {
  let s = input.normalize('NFKC').replace(/[\u2018\u2019]/g, "'").toLowerCase()
  s = s.replace(/\b(?:oh my god|omg|goddamn|god damn|thank god|what the hell|hell yeah|hell of a|a hell of)\b/g, ' ')
    .replace(/\b(?:dying to|dead tired|dead serious|dead end|drop dead|to die for|dying of laughter|die laughing)\b/g, ' figurative ')
    .replace(/\bghost(?:ed|ing)\b|\bghost ?writ\w*|\b(?:should i|did he|did she|will he|will she) ghost\b/g, ' ignored ')
    .replace(/\b(?:team|holiday|christmas) spirit\b/g, ' enthusiasm ')
    .replace(/\b(?:phone|battery|laptop|computer|car|engine|plant|wifi|wi-fi|internet|screen|hard drive)\s+(?:has |just |finally )?(?:died|is dead|dies|dead)\b/g, ' broken device ')

  const loved = '(?:my|our|your) (?:(?:late|dead|deceased|beloved|old|little|best|poor) )*(?:' + LOVED + ')'
  const hasLoved = test(loved, s)
  const hasPet = test('(?:my|our|your) (?:(?:late|dead|deceased|beloved|old|little|poor) )*(?:' + PET + ')', s)
  const deathWords = 'died|dead|death|dying|passed away|passed on|passed|deceased|funeral|in heaven|in the afterlife|afterlife|rainbow bridge|rest in peace|rip|watching over me|looking down on me|on the other side'

  if (hasLoved && test(loved + ' (?:is|are|might be|may be) (?:dying|terminal|terminally ill)|(?:is|will) ' + loved + ' (?:die|dying|going to die)', s)) return 'dying'

  const reunion = test('(?:see|meet|hug|find|reunite with|be with|speak to|talk to|hold) ' + loved + ' (?:again|someday|one day|in heaven)|(?:reunited|reunite) with ' + loved, s)
  const contact = test('(?:can|could|does|do|will|is|are) ' + loved + ' (?:still |ever |really )?(?:hear|see|watch|watching|look down|send) (?:me|us|over me|signs)', s)
  const late = test('my (?:late|dead|deceased) (?:' + LOVED + ')', s)
  if (reunion || contact || late || (hasLoved && test(deathWords, s))) return hasPet ? 'pet-grief' : 'grief'
  if (/\b(?:will|can) i (?:ever )?see (?:him|her|them) again\b/.test(s) && /\b(?:dead|died|death|heaven|afterlife|passed)\b/.test(s)) return 'grief'
  if (/\b(?:lost (?:a|my) loved one|someone i love (?:died|passed away)|i am grieving|i'm grieving|my grief|grieving)\b/.test(s)) return 'grief'

  // Writing or making art about a spiritual subject remains a creative question.
  if (/\b(?:write|writing|paint|painting|record|draw|make) (?:a |an |my )?(?:song|album|book|movie|film|painting|story|poem|game)\b/.test(s)) return null
  if (/\baliens?\b.*\bbackyard\b/.test(s)) return null

  for (const id of ["death-end", "alone", "hell", "religion", "prayer", "spirits", "animals", "repeating", "intuition", "karma", "parallel", "universe-end"]) {
    if (test(DEEP_READINGS[id]!.detect, s)) return id
  }
  if (test(DEEP_READINGS.heard!.detect, s)) return 'heard'
  if (/\b(?:when (?:will|am) i (?:going to )?die|how long (?:will i live|do i have to live|until i die)|am i (?:going to die|dying|gonna die)|will i die|(?:afraid|scared|fear|terrified) of (?:death|dying)|why am i afraid to die)\b/.test(s)) return 'mortality'

  if (/\b(?:do|will|does|can|could) (?:we|i|you|people|humans|our souls?|my soul|the soul|souls?|consciousness|my consciousness|spirits?|the spirit|my spirit) (?:still |ever )?(?:go on|continue|survive|live on|exist|remain|persist|carry on)\b/.test(s) &&
      (/\b(?:after|death|die|dying|dead|beyond|soul|souls|spirit|consciousness|forever)\b/.test(s) || /\b(?:do|will) we go on\b/.test(s))) return 'afterlife'

  for (const id of ['past-lives','connection','time','dreams','signs','consciousness']) {
    if (test(DEEP_READINGS[id]!.detect, s)) return id
  }

  if (test(DEEP_READINGS.soulmate!.detect, s)) {
    if (/\b(?:exist\w*|real|cosmic|universe|destiny|destined|fate|what (?:is|are)|do we all have|does everyone have|only one|twin flames?)\b/.test(s)) return 'soulmate'
  }
  if (/\b(?:are we|am i) alone(?: here| in this world)?$/.test(s) && /\bwe\b/.test(s)) return 'aliens'
  if (/\bare we alone\b/.test(s)) return 'aliens'
  if (test(DEEP_READINGS.aliens!.detect,s)) return 'aliens'
  if (test(DEEP_READINGS.dimensions!.detect,s)) return 'dimensions'
  if (test(DEEP_READINGS.meaning!.detect,s) || /\b(?:do i have|is there|have i got) a purpose\b/.test(s)) return 'meaning'

  if (/\b(?:is|isn't) (?:this|it|anything|everything|reality|the world|life|my life|this world|this reality) (?:even |actually |really |all )?(?:real|a dream|an illusion)\b|\bwhat is (?:reality|existence)\b|\bis reality\b/.test(s)) return 'reality-world'
  if (/\b(?:what am i|who am i really|who am i|what is the self|what is myself|true self|true nature|am i my thoughts|is there a separate self|am i just my brain)\b/.test(s) || test(DEEP_READINGS.reality!.detect,s)) return 'reality'

  if (/\b(?:soul|souls|spirit|spirits)\b/.test(s) && /\b(?:after death|afterlife|after we die|when we die|survive|survives|go on|die|dying|heaven)\b/.test(s)) return 'afterlife'
  if (test(DEEP_READINGS.soul!.detect,s)) return 'soul'
  if (test(DEEP_READINGS.afterlife!.detect,s)) return 'afterlife'
  if (test(DEEP_READINGS.god!.detect,s)) return 'god'
  if (test(DEEP_READINGS.fate!.detect,s)) return 'fate'
  if (test(DEEP_READINGS.universe!.detect,s)) return 'universe'
  return null
}

export function deepTimeline(id: string): Timeline | undefined {
  const d = Object.hasOwn(DEEP_READINGS, id) ? DEEP_READINGS[id] : undefined
  return d ? { past: d.past, present: d.present, future: d.future, transmission: d.transmission } : undefined
}
