/**
 * Compatibility re-exports. The Oracle book is the 12 Core Fragments
 * in `./fragments`. Old 16-glyph ids are gone; history uses decoder:v2.
 */
export {
  SAMPLE_ORACLE_ERAS,
  CORE_FRAGMENTS,
  CORE_FRAGMENTS as SAMPLE_ORACLE_SYMBOLS,
  SAMPLE_ORACLE_VIBE_NUMBERS,
  SAMPLE_ORACLE_VIBE_HOURS,
  SAMPLE_ORACLE_VIBE_COLORS,
  SAMPLE_ORACLE_VIBE_TIPS,
  type OracleEra,
  type CoreFragment,
  type CoreFragment as OracleGlyphBook,
  type Fragment as OracleSymbol,
  type FragmentId,
  type FragmentId as OracleSymbolId,
} from './fragments'
