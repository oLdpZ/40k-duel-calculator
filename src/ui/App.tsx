import { useMemo, useState } from 'react'
import type { CSSProperties } from 'react'
import type { Unit } from '../domain/types'
import { UNIT_OPTIONS, unitByKey } from './catalog'
import {
  buildContext,
  buildExtraHooks,
  previewEngagement,
  runDuel,
  runClash,
  withModelCount,
  keywordChipLabel,
  MIN_MODELS,
  MAX_MODELS,
  type Mode,
  type Obscured,
  type TerrainState,
  type DuelOutcome,
} from './duel'
import type { TerrainCategory } from '../domain/types'

// ---- palette (Necron grimdark, per approved design) ----
const GREEN = '#5dff88'
const BRONZE = '#b0824a'

const clip = (px: number) =>
  `polygon(0 0,calc(100% - ${px}px) 0,100% ${px}px,100% 100%,${px}px 100%,0 calc(100% - ${px}px))`

function fmt(n: number, d: number): string {
  const r = Math.round(n * 10 ** d) / 10 ** d
  return r.toFixed(d).replace('.', ',')
}

function statOf(u: Unit): { k: string; v: string }[] {
  const m = u.models[0]!
  const arr = [
    { k: 'T', v: '' + m.toughness },
    { k: 'SV', v: m.save + '+' },
    { k: 'W', v: '' + m.wounds },
    { k: 'OC', v: '' + m.objectiveControl },
  ]
  if (m.invuln) arr.push({ k: 'INV', v: m.invuln + '++' })
  if (m.feelNoPain) arr.push({ k: 'FNP', v: m.feelNoPain + '+' })
  return arr
}

const panel: CSSProperties = {
  border: '1px solid #1c2b24',
  background: '#0a0f0d',
  clipPath: clip(11),
}
const sectionHead: CSSProperties = {
  display: 'flex',
  alignItems: 'center',
  gap: 8,
  padding: '11px 14px',
  borderBottom: '1px solid #16211c',
}
const statChip: CSSProperties = {
  fontFamily: "'JetBrains Mono',monospace",
  fontSize: 11,
  color: '#c9dbd0',
  background: '#0e1512',
  border: '1px solid #1e2e27',
  padding: '4px 8px',
  letterSpacing: '0.3px',
}
const microLabel: CSSProperties = {
  fontSize: 9.5,
  letterSpacing: '2px',
  color: '#6f8579',
  fontWeight: 600,
}

export default function App() {
  const [screen, setScreen] = useState<'setup' | 'results'>('setup')
  const [attackerKey, setAttackerKey] = useState('macrocytes')
  const [defenderKey, setDefenderKey] = useState('defender')
  const [attackerCount, setAttackerCount] = useState(() => unitByKey('macrocytes').models.length)
  const [defenderCount, setDefenderCount] = useState(() => unitByKey('defender').models.length)
  const [mode, setMode] = useState<Mode>('ranged')
  const [enabled, setEnabled] = useState<Record<string, boolean> | null>(null)
  const [terrain, setTerrain] = useState<TerrainState>({
    category: 'exposed',
    obscured: 'none',
    hiddenEligible: false,
    rangeTo: 12,
  })
  const [plus, setPlus] = useState(false)
  const [minus, setMinus] = useState(false)
  const [battleMode, setBattleMode] = useState<'duel' | 'clash'>('duel')
  const [reanim, setReanim] = useState(true)        // defender reanimation (duel + clash)
  const [reanimAtk, setReanimAtk] = useState(true)  // attacker reanimation (clash only)
  const [grossMean, setGrossMean] = useState<number | null>(null)
  const [clash, setClash] = useState<import('../engine/clashResult').ClashResult | null>(null)
  const [outcome, setOutcome] = useState<DuelOutcome | null>(null)
  const [matchup, setMatchup] = useState('')

  const baseAttacker = unitByKey(attackerKey)
  const baseDefender = unitByKey(defenderKey)
  const attacker = useMemo(() => withModelCount(baseAttacker, attackerCount), [baseAttacker, attackerCount])
  const defender = useMemo(() => withModelCount(baseDefender, defenderCount), [baseDefender, defenderCount])

  const isEnabled = (name: string) => (enabled === null ? true : !!enabled[name])
  const enableAll = (u: Unit): Record<string, boolean> =>
    Object.fromEntries(u.weapons.map((w) => [w.name, true]))

  const onAttackerChange = (key: string) => {
    setAttackerKey(key)
    setAttackerCount(unitByKey(key).models.length)
    setEnabled(enableAll(unitByKey(key)))
  }
  const onDefenderChange = (key: string) => {
    setDefenderKey(key)
    setDefenderCount(unitByKey(key).models.length)
  }
  const toggleWeapon = (name: string) => {
    const base = enabled ?? enableAll(attacker)
    setEnabled({ ...base, [name]: !base[name] })
  }

  const context = useMemo(() => buildContext(terrain), [terrain])
  const eng = useMemo(() => previewEngagement(defender, context), [defender, context])

  const simulate = () => {
    setMatchup((`${attackerCount}× ${baseAttacker.name} → ${defenderCount}× ${baseDefender.name}`).toUpperCase())
    if (battleMode === 'clash') {
      setClash(runClash(attacker, defender, reanimAtk && !!attacker.reanimation, reanim && !!defender.reanimation))
      setOutcome(null)
      setGrossMean(null)
      setScreen('results')
      return
    }
    const useReanim = reanim && !!defender.reanimation
    const primary = runDuel(attacker, mode, enabled, defender, context, buildExtraHooks(plus, minus), useReanim)
    setOutcome(primary)
    if (useReanim && primary.kind === 'result') {
      const gross = runDuel(attacker, mode, enabled, defender, context, buildExtraHooks(plus, minus), false)
      setGrossMean(gross.kind === 'result' ? gross.result.meanModelsKilled : null)
    } else {
      setGrossMean(null)
    }
    setClash(null)
    setScreen('results')
  }

  const modeWeapons = attacker.weapons.filter((w) => w.kind === mode)

  return (
    <div
      style={{
        minHeight: '100vh',
        width: '100%',
        display: 'flex',
        justifyContent: 'center',
        background:
          'radial-gradient(120% 60% at 50% -10%, rgba(93,255,136,0.06), transparent 60%),' +
          'repeating-linear-gradient(0deg, rgba(255,255,255,0.012) 0 1px, transparent 1px 3px),' +
          '#050706',
      }}
    >
      <div
        style={{
          width: '100%',
          maxWidth: 480,
          minHeight: '100vh',
          background: 'linear-gradient(180deg,#070a09 0%,#060807 100%)',
          borderLeft: '1px solid #16211c',
          borderRight: '1px solid #16211c',
          position: 'relative',
          paddingBottom: 40,
        }}
      >
        <Header />

        {screen === 'setup' && (
          <main style={{ padding: '16px 16px 24px', display: 'flex', flexDirection: 'column', gap: 16 }}>
            {/* BATTLE MODE */}
            <section style={{ ...panel, display: 'flex', border: '1px solid #274035' }}>
              <SegBtn label="◈ DUELLO (1 DIREZIONE)" on={battleMode === 'duel'} onClick={() => setBattleMode('duel')} />
              <SegBtn label="⚔ SCONTRO ALL'ULTIMO SANGUE" on={battleMode === 'clash'} onClick={() => setBattleMode('clash')} />
            </section>

            {/* ATTACKER */}
            <section style={panel}>
              <div style={sectionHead}>
                <span style={{ width: 5, height: 14, background: GREEN, boxShadow: `0 0 7px ${GREEN}` }} />
                <h2 style={{ margin: 0, fontSize: 11, letterSpacing: '3px', fontWeight: 700, color: '#8fb8a3' }}>
                  ATTACCANTE
                </h2>
              </div>
              <div style={{ padding: 14 }}>
                <Dropdown
                  value={attackerKey}
                  onChange={onAttackerChange}
                  borderColor="#274035"
                  arrowColor={GREEN}
                />
                <Stepper label="MODELLI NELL'UNITÀ" count={attackerCount} setCount={setAttackerCount} accent={GREEN} />
                <StatRow stats={statOf(attacker)} />

                {battleMode === 'clash' && attacker.reanimation && (
                  <div style={{ marginTop: 12 }}>
                    <div style={{ ...microLabel, marginBottom: 7 }}>ABILITÀ D'ESERCITO</div>
                    <ChipBtn label={`⟲ Reanimation Protocols (${attacker.reanimation})`} on={reanimAtk} onClick={() => setReanimAtk((v) => !v)} />
                  </div>
                )}

                {battleMode === 'duel' && (
                  <>
                {/* mode segment */}
                <div style={{ marginTop: 14, display: 'flex', border: '1px solid #274035', background: '#0b100e' }}>
                  <SegBtn label="◈ TIRO" on={mode === 'ranged'} onClick={() => setMode('ranged')} />
                  <SegBtn label="⚔ COMBATTIMENTO" on={mode === 'melee'} onClick={() => setMode('melee')} />
                </div>

                {/* weapons */}
                <div style={{ marginTop: 12, display: 'flex', flexDirection: 'column', gap: 7 }}>
                  <div style={{ ...microLabel, marginBottom: 1 }}>ARMI ATTIVE</div>
                  {modeWeapons.map((w) => {
                    const on = isEnabled(w.name)
                    const skillPref = w.kind === 'melee' ? 'WS' : 'BS'
                    const apLbl = w.ap === 0 ? '0' : '-' + w.ap
                    const line = `A${w.attacks} · ${skillPref}${w.skill}+ · S${w.strength} · AP${apLbl} · D${w.damage}`
                    return (
                      <button
                        key={w.name}
                        onClick={() => toggleWeapon(w.name)}
                        style={{
                          display: 'flex',
                          alignItems: 'flex-start',
                          gap: 11,
                          width: '100%',
                          textAlign: 'left',
                          padding: '11px 12px',
                          cursor: 'pointer',
                          border: `1px solid ${on ? '#2c5f43' : '#1a2620'}`,
                          background: on ? 'rgba(93,255,136,0.05)' : '#0b100e',
                          fontFamily: "'Oxanium',sans-serif",
                        }}
                      >
                        <span
                          style={{
                            flex: 'none',
                            width: 15,
                            height: 15,
                            marginTop: 2,
                            border: `1px solid ${on ? GREEN : '#3a4d44'}`,
                            background: on ? GREEN : 'transparent',
                            boxShadow: on ? '0 0 8px rgba(93,255,136,0.6)' : 'none',
                            clipPath: clip(4),
                          }}
                        />
                        <span style={{ flex: 1, minWidth: 0 }}>
                          <span style={{ display: 'flex', alignItems: 'center', gap: 7, flexWrap: 'wrap' }}>
                            <span style={{ fontSize: 13, fontWeight: 700, color: on ? '#eaf6ef' : '#7d9a8a', letterSpacing: '0.3px' }}>
                              {w.name}
                            </span>
                            <span style={{ fontSize: 9, color: '#7d9a8a', border: '1px solid #24382f', padding: '1px 5px', letterSpacing: '0.5px' }}>
                              {w.range === 'melee' ? 'MISCHIA' : w.range + '"'}
                            </span>
                            {w.keywords.map((k) => (
                              <span
                                key={keywordChipLabel(k)}
                                style={{ fontSize: 8.5, color: BRONZE, border: '1px solid #4a3a1f', padding: '1px 5px', letterSpacing: '0.5px', fontWeight: 600 }}
                              >
                                {keywordChipLabel(k)}
                              </span>
                            ))}
                          </span>
                          <span
                            style={{ display: 'block', fontFamily: "'JetBrains Mono',monospace", fontSize: 11, color: '#a9c2b5', marginTop: 5, letterSpacing: '0.4px' }}
                          >
                            {line}
                          </span>
                        </span>
                      </button>
                    )
                  })}
                  {modeWeapons.length === 0 && (
                    <div style={{ fontSize: 11, color: '#6f8579', fontStyle: 'italic', padding: '6px 2px' }}>
                      Nessun'arma di questo tipo per questa unità.
                    </div>
                  )}
                </div>
                  </>
                )}
              </div>
            </section>

            {/* DEFENDER */}
            <section style={panel}>
              <div style={sectionHead}>
                <span style={{ width: 5, height: 14, background: BRONZE, boxShadow: '0 0 7px rgba(176,130,74,0.6)' }} />
                <h2 style={{ margin: 0, fontSize: 11, letterSpacing: '3px', fontWeight: 700, color: '#c2a175' }}>
                  DIFENSORE
                </h2>
              </div>
              <div style={{ padding: 14 }}>
                <Dropdown value={defenderKey} onChange={onDefenderChange} borderColor="#3a3320" arrowColor={BRONZE} />
                <Stepper label="MODELLI NELL'UNITÀ" count={defenderCount} setCount={setDefenderCount} accent={BRONZE} />
                <StatRow stats={statOf(defender)} />
                {defender.reanimation && (
                  <div style={{ marginTop: 12 }}>
                    <div style={{ ...microLabel, marginBottom: 7 }}>ABILITÀ D'ESERCITO</div>
                    <ChipBtn
                      label={`⟲ Reanimation Protocols (${defender.reanimation})`}
                      on={reanim}
                      onClick={() => setReanim((v) => !v)}
                    />
                  </div>
                )}
              </div>
            </section>

            {/* TERRAIN */}
            {battleMode === 'duel' && (
            <section style={panel}>
              <div style={sectionHead}>
                <span style={{ width: 5, height: 14, background: GREEN, boxShadow: `0 0 7px ${GREEN}` }} />
                <h2 style={{ margin: 0, fontSize: 11, letterSpacing: '3px', fontWeight: 700, color: '#8fb8a3' }}>
                  TERRENO DEL DIFENSORE
                </h2>
              </div>
              <div style={{ padding: 14, display: 'flex', flexDirection: 'column', gap: 13 }}>
                <div>
                  <div style={{ ...microLabel, marginBottom: 7 }}>CATEGORIA</div>
                  <div style={{ display: 'flex', gap: 6 }}>
                    {(['exposed', 'light', 'dense'] as TerrainCategory[]).map((c) => (
                      <PillBtn
                        key={c}
                        label={c[0]!.toUpperCase() + c.slice(1)}
                        active={terrain.category === c}
                        onClick={() => setTerrain((t) => ({ ...t, category: c }))}
                      />
                    ))}
                  </div>
                </div>

                <div>
                  <div style={{ ...microLabel, marginBottom: 7 }}>VISIBILITÀ (OBSCURED)</div>
                  <div style={{ display: 'flex', gap: 6 }}>
                    {(['none', 'partial', 'full'] as Obscured[]).map((o) => (
                      <PillBtn
                        key={o}
                        label={o[0]!.toUpperCase() + o.slice(1)}
                        active={terrain.obscured === o}
                        danger={o === 'full'}
                        onClick={() => setTerrain((t) => ({ ...t, obscured: o }))}
                      />
                    ))}
                  </div>
                </div>

                <div style={{ display: 'flex', gap: 12, alignItems: 'flex-end' }}>
                  <button
                    onClick={() => setTerrain((t) => ({ ...t, hiddenEligible: !t.hiddenEligible }))}
                    style={{
                      flex: 1,
                      display: 'flex',
                      alignItems: 'center',
                      gap: 9,
                      padding: '10px 12px',
                      cursor: 'pointer',
                      border: `1px solid ${terrain.hiddenEligible ? '#2c5f43' : '#1e2e27'}`,
                      background: terrain.hiddenEligible ? 'rgba(93,255,136,0.05)' : '#0b100e',
                      fontFamily: "'Oxanium',sans-serif",
                    }}
                  >
                    <span
                      style={{
                        flex: 'none',
                        width: 15,
                        height: 15,
                        border: `1px solid ${terrain.hiddenEligible ? GREEN : '#3a4d44'}`,
                        background: terrain.hiddenEligible ? GREEN : 'transparent',
                        boxShadow: terrain.hiddenEligible ? '0 0 8px rgba(93,255,136,0.6)' : 'none',
                        clipPath: clip(4),
                      }}
                    />
                    <span style={{ textAlign: 'left', fontSize: 12, fontWeight: 600, color: '#c9dbd0' }}>
                      Hidden eligible
                    </span>
                  </button>
                  <div style={{ width: 118 }}>
                    <div style={{ ...microLabel, letterSpacing: '1.5px', marginBottom: 6 }}>RANGE (POLLICI)</div>
                    <input
                      type="number"
                      value={terrain.rangeTo}
                      onChange={(e) => setTerrain((t) => ({ ...t, rangeTo: Number(e.target.value) }))}
                      min={0}
                      max={72}
                      style={{
                        width: '100%',
                        background: '#0e1512',
                        color: '#eaf6ef',
                        border: '1px solid #274035',
                        padding: '9px 11px',
                        fontSize: 13,
                        fontWeight: 600,
                        outline: 'none',
                      }}
                    />
                  </div>
                </div>

                <CoverHint eng={eng} obscured={terrain.obscured} />
              </div>
            </section>
            )}

            {/* MODIFIERS */}
            {battleMode === 'duel' && (
            <section style={{ ...panel, padding: 14 }}>
              <div style={{ ...microLabel, marginBottom: 9 }}>MODIFICATORI EXTRA A COLPIRE</div>
              <div style={{ display: 'flex', gap: 8 }}>
                <ChipBtn label="+1 a colpire" on={plus} onClick={() => setPlus((v) => !v)} />
                <ChipBtn label="−1 a colpire" on={minus} onClick={() => setMinus((v) => !v)} />
              </div>
            </section>
            )}

            {/* SIMULATE */}
            <button
              onClick={simulate}
              style={{
                marginTop: 2,
                width: '100%',
                padding: 17,
                background: 'linear-gradient(180deg,#5dff88,#33d666)',
                color: '#03150a',
                border: 'none',
                fontFamily: "'Oxanium',sans-serif",
                fontSize: 15,
                fontWeight: 800,
                letterSpacing: '3px',
                cursor: 'pointer',
                boxShadow: '0 0 22px rgba(93,255,136,0.35),0 3px 0 #1c7a3e',
                clipPath: clip(12),
              }}
            >
              ▶ SIMULA {battleMode === 'clash' ? 'SCONTRO' : 'DUELLO'}
            </button>
            <FootNote />
          </main>
        )}

        {screen === 'results' && (
          <main style={{ padding: '16px 16px 28px', display: 'flex', flexDirection: 'column', gap: 15 }}>
            <button
              onClick={() => setScreen('setup')}
              style={{
                alignSelf: 'flex-start',
                background: 'none',
                border: '1px solid #274035',
                color: '#8fb8a3',
                fontFamily: "'Oxanium',sans-serif",
                fontSize: 11,
                fontWeight: 600,
                letterSpacing: '1.5px',
                padding: '8px 13px',
                cursor: 'pointer',
              }}
            >
              ← MODIFICA {battleMode === 'clash' ? 'SCONTRO' : 'DUELLO'}
            </button>

            {clash && <ClashResults result={clash} matchup={matchup} />}
            {!clash && outcome?.kind === 'invisible' && <InvisibleState />}
            {!clash && outcome?.kind === 'result' && (
              <Results result={outcome.result} defenderCount={defender.models.length} matchup={matchup} grossMean={grossMean} />
            )}
          </main>
        )}
      </div>
    </div>
  )
}

// ---------- small components ----------

function Header() {
  return (
    <header
      style={{
        padding: '18px 18px 14px',
        borderBottom: '1px solid #16211c',
        position: 'sticky',
        top: 0,
        zIndex: 20,
        background: 'linear-gradient(180deg,rgba(6,9,8,0.97),rgba(6,9,8,0.88))',
        backdropFilter: 'blur(6px)',
      }}
    >
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 11 }}>
          <div
            style={{
              width: 30,
              height: 30,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              border: '1px solid #2c5f43',
              clipPath: clip(7),
              background: 'rgba(93,255,136,0.06)',
            }}
          >
            <div
              style={{
                width: 11,
                height: 11,
                borderRadius: '50%',
                background: GREEN,
                boxShadow: `0 0 8px ${GREEN},0 0 2px #fff inset`,
                animation: 'gaussPulse 2.4s ease-in-out infinite',
              }}
            />
          </div>
          <div>
            <div style={{ fontSize: 15, fontWeight: 800, letterSpacing: '1.5px', lineHeight: 1, color: '#eaf6ef' }}>
              40K DUEL <span style={{ color: GREEN }}>CALC</span>
            </div>
            <div style={{ fontSize: 9.5, letterSpacing: '2.5px', color: '#7d9a8a', marginTop: 3, fontWeight: 600 }}>
              MONTE CARLO · 11ª ED.
            </div>
          </div>
        </div>
        <div
          style={{
            fontSize: 9,
            letterSpacing: '2px',
            color: BRONZE,
            border: '1px solid #4a3a1f',
            padding: '4px 8px',
            fontWeight: 700,
            background: 'rgba(176,130,74,0.06)',
          }}
        >
          NECRON
        </div>
      </div>
    </header>
  )
}

function Dropdown({
  value,
  onChange,
  borderColor,
  arrowColor,
}: {
  value: string
  onChange: (key: string) => void
  borderColor: string
  arrowColor: string
}) {
  return (
    <div style={{ position: 'relative' }}>
      <select
        value={value}
        onChange={(e) => onChange(e.target.value)}
        style={{
          width: '100%',
          appearance: 'none',
          WebkitAppearance: 'none',
          background: '#0e1512',
          color: '#eaf6ef',
          border: `1px solid ${borderColor}`,
          padding: '12px 34px 12px 13px',
          fontSize: 14,
          fontWeight: 600,
          letterSpacing: '0.4px',
          outline: 'none',
        }}
      >
        {UNIT_OPTIONS.map((o) => (
          <option key={o.key} value={o.key}>
            {o.name}
          </option>
        ))}
      </select>
      <span style={{ position: 'absolute', right: 13, top: '50%', transform: 'translateY(-50%)', color: arrowColor, pointerEvents: 'none', fontSize: 11 }}>
        ▼
      </span>
    </div>
  )
}

function StatRow({ stats }: { stats: { k: string; v: string }[] }) {
  return (
    <div style={{ marginTop: 11, display: 'flex', flexWrap: 'wrap', gap: 6 }}>
      {stats.map((s) => (
        <span key={s.k} style={statChip}>
          <span style={{ color: '#6f8579' }}>{s.k}</span> {s.v}
        </span>
      ))}
    </div>
  )
}

function Stepper({
  label,
  count,
  setCount,
  accent,
}: {
  label: string
  count: number
  setCount: (n: number) => void
  accent: string
}) {
  const clamp = (n: number) => Math.max(MIN_MODELS, Math.min(MAX_MODELS, n))
  const set = (n: number) => setCount(clamp(n))
  const btn: CSSProperties = {
    width: 38,
    height: 38,
    flex: 'none',
    border: `1px solid ${accent}`,
    background: 'rgba(93,255,136,0.06)',
    color: accent,
    fontFamily: "'Oxanium',sans-serif",
    fontSize: 20,
    fontWeight: 700,
    lineHeight: 1,
    cursor: 'pointer',
    clipPath: clip(5),
  }
  return (
    <div style={{ marginTop: 12 }}>
      <div style={{ ...microLabel, marginBottom: 7 }}>{label}</div>
      <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
        <button onClick={() => set(count - 1)} aria-label="meno un modello" style={btn}>
          −
        </button>
        <input
          type="number"
          value={count}
          min={MIN_MODELS}
          max={MAX_MODELS}
          onChange={(e) => set(Number(e.target.value))}
          style={{
            width: 64,
            textAlign: 'center',
            background: '#0e1512',
            color: '#eaf6ef',
            border: '1px solid #274035',
            padding: '9px 6px',
            fontSize: 16,
            fontWeight: 700,
            outline: 'none',
          }}
        />
        <button onClick={() => set(count + 1)} aria-label="più un modello" style={btn}>
          +
        </button>
        <span style={{ fontSize: 11, color: '#6f8579', letterSpacing: '0.5px', marginLeft: 2 }}>
          modelli
        </span>
      </div>
    </div>
  )
}

function SegBtn({ label, on, onClick }: { label: string; on: boolean; onClick: () => void }) {
  return (
    <button
      onClick={onClick}
      style={{
        flex: 1,
        padding: '11px 6px',
        border: 'none',
        background: on ? 'linear-gradient(180deg,rgba(93,255,136,0.16),rgba(93,255,136,0.06))' : 'none',
        color: on ? GREEN : '#7d9a8a',
        boxShadow: on ? `inset 0 -2px 0 ${GREEN}` : 'none',
        fontFamily: "'Oxanium',sans-serif",
        fontSize: 11,
        fontWeight: 700,
        letterSpacing: '1px',
        cursor: 'pointer',
      }}
    >
      {label}
    </button>
  )
}

function PillBtn({ label, active, danger, onClick }: { label: string; active: boolean; danger?: boolean; onClick: () => void }) {
  const border = active ? (danger ? '#6a2626' : '#2c5f43') : '#1e2e27'
  const bg = active ? (danger ? 'rgba(255,90,90,0.1)' : 'rgba(93,255,136,0.1)') : '#0b100e'
  const color = active ? (danger ? '#ff8f8f' : GREEN) : '#7d9a8a'
  return (
    <button
      onClick={onClick}
      style={{
        flex: 1,
        padding: '10px 4px',
        fontFamily: "'Oxanium',sans-serif",
        fontSize: 11,
        fontWeight: 600,
        letterSpacing: '0.5px',
        cursor: 'pointer',
        border: `1px solid ${border}`,
        background: bg,
        color,
      }}
    >
      {label}
    </button>
  )
}

function ChipBtn({ label, on, onClick }: { label: string; on: boolean; onClick: () => void }) {
  return (
    <button
      onClick={onClick}
      style={{
        flex: 1,
        padding: 11,
        fontFamily: "'Oxanium',sans-serif",
        fontSize: 12,
        fontWeight: 600,
        letterSpacing: '0.5px',
        cursor: 'pointer',
        border: `1px solid ${on ? '#2c5f43' : '#1e2e27'}`,
        background: on ? 'rgba(93,255,136,0.1)' : '#0b100e',
        color: on ? GREEN : '#7d9a8a',
      }}
    >
      {label}
    </button>
  )
}

function CoverHint({ eng, obscured }: { eng: { visible: boolean; hasCover: boolean }; obscured: Obscured }) {
  let text: string, icon: string, color: string, border: string, bg: string
  if (!eng.visible) {
    text =
      obscured === 'full'
        ? 'Bersaglio non visibile — impossibile calcolare'
        : 'Bersaglio nascosto (Hidden > 15") — impossibile calcolare'
    icon = '⚠'
    color = '#ff8f8f'
    border = '#6a2626'
    bg = 'rgba(255,90,90,0.06)'
  } else if (eng.hasCover) {
    text = 'Copertura: −1 a colpire'
    icon = '◈'
    color = GREEN
    border = '#2c5f43'
    bg = 'rgba(93,255,136,0.05)'
  } else {
    text = 'Nessun effetto di copertura'
    icon = '○'
    color = '#7d9a8a'
    border = '#1e2e27'
    bg = '#0b100e'
  }
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 9, padding: '11px 13px', border: `1px solid ${border}`, background: bg }}>
      <span style={{ fontSize: 14, color }}>{icon}</span>
      <span style={{ fontSize: 12, fontWeight: 600, letterSpacing: '0.3px', color }}>{text}</span>
    </div>
  )
}

function FootNote() {
  const iters = 50000
  const err = fmt(Math.max(100 / Math.sqrt(iters), 0.1), 1)
  return (
    <div style={{ textAlign: 'center', fontFamily: "'JetBrains Mono',monospace", fontSize: 10, color: '#5c7268', letterSpacing: '0.5px' }}>
      {iters.toLocaleString('it-IT')} iterazioni · errore &lt;{err}%
    </div>
  )
}

function InvisibleState() {
  return (
    <section
      style={{
        border: '1px solid #6a2626',
        background: 'linear-gradient(180deg,#1a0c0c,#120808)',
        padding: '30px 22px',
        textAlign: 'center',
        clipPath: clip(12),
      }}
    >
      <div style={{ fontSize: 34, marginBottom: 12 }}>⚠</div>
      <div style={{ fontSize: 16, fontWeight: 800, letterSpacing: '1px', color: '#ff8f8f', marginBottom: 8 }}>
        BERSAGLIO NON VISIBILE
      </div>
      <div style={{ fontSize: 12.5, color: '#c9a5a5', lineHeight: 1.6, maxWidth: 300, margin: '0 auto' }}>
        Il difensore non può essere bersagliato (obscured full o Hidden oltre 15"). Impossibile calcolare la
        simulazione.
      </div>
      <div style={{ marginTop: 16, fontFamily: "'JetBrains Mono',monospace", fontSize: 10, color: '#8a6060', letterSpacing: '0.5px' }}>
        11ª ED. · REGOLA DI VISIBILITÀ
      </div>
    </section>
  )
}

function Results({
  result,
  defenderCount,
  matchup,
  grossMean,
}: {
  result: import('../engine/result').DamageResult
  defenderCount: number
  matchup: string
  grossMean: number | null
}) {
  const N = defenderCount
  const dist = result.killDistribution
  const bars = Array.from({ length: N + 1 }, (_, k) => ({ killed: k, p: dist[k] ?? 0 }))
  const maxP = Math.max(...bars.map((b) => b.p), 0)
  const mean = result.meanModelsKilled
  const iters = result.iterations
  const err = fmt(Math.max(100 / Math.sqrt(iters), 0.1), 1)
  const atLeast = Array.from({ length: N }, (_, i) => {
    const x = i + 1
    return { x, p: result.pAtLeast(x) }
  })

  return (
    <>
      {/* headline */}
      <section
        style={{
          border: '1px solid #274035',
          background: 'linear-gradient(180deg,#0b1712,#081009)',
          padding: '20px 18px',
          clipPath: clip(12),
          position: 'relative',
          overflow: 'hidden',
        }}
      >
        <div style={{ position: 'absolute', inset: 0, background: 'repeating-linear-gradient(0deg,rgba(93,255,136,0.04) 0 1px,transparent 1px 5px)', pointerEvents: 'none' }} />
        <div style={{ fontSize: 9.5, letterSpacing: '2.5px', color: '#7d9a8a', fontWeight: 600 }}>{matchup}</div>
        <div style={{ display: 'flex', alignItems: 'baseline', gap: 10, marginTop: 10 }}>
          <span style={{ fontFamily: "'JetBrains Mono',monospace", fontSize: 58, fontWeight: 700, lineHeight: 0.9, color: GREEN, textShadow: '0 0 24px rgba(93,255,136,0.5)' }}>
            {fmt(mean, 2)}
          </span>
          <span style={{ fontSize: 13, fontWeight: 600, color: '#a9c2b5', letterSpacing: '0.5px' }}>
            modelli uccisi
            <br />
            <span style={{ color: '#6f8579', fontSize: 11 }}>
              {grossMean !== null ? `(media netta · senza reanim: ${fmt(grossMean, 2)})` : '(media)'}
            </span>
          </span>
        </div>
        <div style={{ marginTop: 14, display: 'flex', gap: 22, borderTop: '1px solid #1c2b24', paddingTop: 13 }}>
          <div>
            <div style={{ fontFamily: "'JetBrains Mono',monospace", fontSize: 22, fontWeight: 700, color: '#e8f5ee' }}>
              {fmt(result.meanWounds, 1)}
            </div>
            <div style={{ fontSize: 9.5, letterSpacing: '1.5px', color: '#6f8579', marginTop: 3, fontWeight: 600 }}>
              FERITE INFLITTE (media)
            </div>
          </div>
          <div>
            <div style={{ fontFamily: "'JetBrains Mono',monospace", fontSize: 22, fontWeight: 700, color: BRONZE }}>
              {fmt(result.pWipe() * 100, 1)}%
            </div>
            <div style={{ fontSize: 9.5, letterSpacing: '1.5px', color: '#6f8579', marginTop: 3, fontWeight: 600 }}>
              P(SPAZZAMENTO)
            </div>
          </div>
        </div>
      </section>

      {/* histogram */}
      <section style={{ ...panel, padding: '16px 16px 12px' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 }}>
          <h2 style={{ margin: 0, fontSize: 11, letterSpacing: '2.5px', fontWeight: 700, color: '#8fb8a3' }}>
            DISTRIBUZIONE UCCISIONI
          </h2>
          <span style={{ fontSize: 9, letterSpacing: '1px', color: '#6f8579', fontFamily: "'JetBrains Mono',monospace" }}>
            % PROB.
          </span>
        </div>
        <div style={{ position: 'relative', height: 172, display: 'flex', alignItems: 'flex-end', gap: 6, paddingBottom: 2, borderBottom: '1px solid #24382f' }}>
          {bars.map((bar) => (
            <div key={bar.killed} style={{ flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'flex-end', height: '100%', position: 'relative', zIndex: 2 }}>
              <span style={{ fontFamily: "'JetBrains Mono',monospace", fontSize: 9.5, color: '#a9c2b5', marginBottom: 5 }}>
                {fmt(bar.p * 100, 0)}%
              </span>
              <div
                style={{
                  width: '100%',
                  height: `${(maxP > 0 ? (bar.p / maxP) * 100 : 0).toFixed(1)}%`,
                  minHeight: 2,
                  background: 'linear-gradient(180deg,#7dffa4,#2ecf62)',
                  boxShadow: '0 0 10px rgba(93,255,136,0.4)',
                  transformOrigin: 'bottom',
                  animation: 'barRise 0.5s cubic-bezier(.2,.8,.2,1) both',
                }}
              />
            </div>
          ))}
          <div style={{ position: 'absolute', top: 6, bottom: 0, left: `${(((mean + 0.5) / (N + 1)) * 100).toFixed(1)}%`, width: 0, borderLeft: `1.5px dashed ${BRONZE}`, zIndex: 3, pointerEvents: 'none' }}>
            <span style={{ position: 'absolute', top: -2, left: 5, fontFamily: "'JetBrains Mono',monospace", fontSize: 8.5, color: '#d1a875', whiteSpace: 'nowrap', letterSpacing: '0.5px' }}>
              μ {fmt(mean, 2)}
            </span>
          </div>
        </div>
        <div style={{ display: 'flex', gap: 6, marginTop: 6 }}>
          {bars.map((bar) => (
            <span key={bar.killed} style={{ flex: 1, textAlign: 'center', fontFamily: "'JetBrains Mono',monospace", fontSize: 11, color: '#c9dbd0', fontWeight: 500 }}>
              {bar.killed}
            </span>
          ))}
        </div>
        <div style={{ textAlign: 'center', fontSize: 9, letterSpacing: '2px', color: '#6f8579', marginTop: 6, fontWeight: 600 }}>
          MODELLI UCCISI
        </div>
      </section>

      {/* pAtLeast */}
      <section style={{ ...panel, padding: '14px 16px' }}>
        <h2 style={{ margin: '0 0 11px', fontSize: 11, letterSpacing: '2.5px', fontWeight: 700, color: '#8fb8a3' }}>
          PROBABILITÀ CUMULATA
        </h2>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
          {atLeast.map((r) => (
            <div key={r.x} style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
              <span style={{ fontFamily: "'JetBrains Mono',monospace", fontSize: 12, color: '#c9dbd0', width: 40, fontWeight: 600 }}>
                ≥ {r.x}
              </span>
              <div style={{ flex: 1, height: 9, background: '#0e1512', border: '1px solid #1e2e27', overflow: 'hidden' }}>
                <div style={{ height: '100%', width: `${(r.p * 100).toFixed(1)}%`, background: 'linear-gradient(90deg,#2ecf62,#7dffa4)', boxShadow: '0 0 8px rgba(93,255,136,0.35)' }} />
              </div>
              <span style={{ fontFamily: "'JetBrains Mono',monospace", fontSize: 12, color: GREEN, width: 46, textAlign: 'right', fontWeight: 700 }}>
                {fmt(r.p * 100, 1)}%
              </span>
            </div>
          ))}
        </div>
      </section>

      <div style={{ textAlign: 'center', fontFamily: "'JetBrains Mono',monospace", fontSize: 10, color: '#5c7268', letterSpacing: '0.4px', lineHeight: 1.5 }}>
        Monte Carlo · {iters.toLocaleString('it-IT')} iterazioni
        <br />
        errore stimato &lt;{err}%
      </div>
    </>
  )
}

function ClashResults({ result, matchup }: { result: import('../engine/clashResult').ClashResult; matchup: string }) {
  const rows: { label: string; p: number; color: string }[] = [
    { label: 'VINCE ATTACCANTE', p: result.pAttackerWins, color: GREEN },
    { label: 'VINCE DIFENSORE', p: result.pDefenderWins, color: BRONZE },
    { label: 'STALLO', p: result.pStalemate, color: '#7d9a8a' },
  ]
  const dist = result.roundDistribution
  const maxP = Math.max(...dist.slice(1), 0.0001)
  return (
    <>
      <section style={{ border: '1px solid #274035', background: 'linear-gradient(180deg,#0b1712,#081009)', padding: '20px 18px', clipPath: clip(12) }}>
        <div style={{ fontSize: 9.5, letterSpacing: '2.5px', color: '#7d9a8a', fontWeight: 600 }}>{matchup} · ALL'ULTIMO SANGUE</div>
        <div style={{ display: 'flex', alignItems: 'baseline', gap: 10, marginTop: 12 }}>
          <span style={{ fontFamily: "'JetBrains Mono',monospace", fontSize: 46, fontWeight: 700, lineHeight: 0.9, color: GREEN }}>{fmt(result.meanRounds, 1)}</span>
          <span style={{ fontSize: 13, fontWeight: 600, color: '#a9c2b5' }}>round medi<br /><span style={{ color: '#6f8579', fontSize: 11 }}>(scontri decisi · cap {result.cap})</span></span>
        </div>
        <div style={{ marginTop: 16, display: 'flex', flexDirection: 'column', gap: 10 }}>
          {rows.map((r) => (
            <div key={r.label} style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
              <span style={{ fontSize: 10, letterSpacing: '1px', color: '#c9dbd0', width: 118, fontWeight: 600 }}>{r.label}</span>
              <div style={{ flex: 1, height: 12, background: '#0e1512', border: '1px solid #1e2e27', overflow: 'hidden' }}>
                <div style={{ height: '100%', width: `${(r.p * 100).toFixed(1)}%`, background: r.color, boxShadow: `0 0 8px ${r.color}66` }} />
              </div>
              <span style={{ fontFamily: "'JetBrains Mono',monospace", fontSize: 13, color: r.color, width: 52, textAlign: 'right', fontWeight: 700 }}>{fmt(r.p * 100, 1)}%</span>
            </div>
          ))}
        </div>
      </section>

      <section style={{ ...panel, padding: '16px 16px 12px' }}>
        <h2 style={{ margin: '0 0 14px', fontSize: 11, letterSpacing: '2.5px', fontWeight: 700, color: '#8fb8a3' }}>ROUND IN CUI FINISCE</h2>
        <div style={{ height: 150, display: 'flex', alignItems: 'flex-end', gap: 5, borderBottom: '1px solid #24382f', paddingBottom: 2 }}>
          {dist.slice(1).map((p, i) => (
            <div key={i + 1} style={{ flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'flex-end', height: '100%' }}>
              <span style={{ fontFamily: "'JetBrains Mono',monospace", fontSize: 9, color: '#a9c2b5', marginBottom: 4 }}>{fmt(p * 100, 0)}%</span>
              <div style={{ width: '100%', height: `${((p / maxP) * 100).toFixed(1)}%`, minHeight: 2, background: 'linear-gradient(180deg,#7dffa4,#2ecf62)', boxShadow: '0 0 10px rgba(93,255,136,0.4)' }} />
            </div>
          ))}
        </div>
        <div style={{ display: 'flex', gap: 5, marginTop: 6 }}>
          {dist.slice(1).map((_, i) => (
            <span key={i + 1} style={{ flex: 1, textAlign: 'center', fontFamily: "'JetBrains Mono',monospace", fontSize: 10, color: '#c9dbd0' }}>{i + 1}</span>
          ))}
        </div>
        <div style={{ textAlign: 'center', fontSize: 9, letterSpacing: '2px', color: '#6f8579', marginTop: 6, fontWeight: 600 }}>ROUND</div>
      </section>
    </>
  )
}
