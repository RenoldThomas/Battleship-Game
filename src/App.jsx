import { useState } from 'react'

import {
  COLUMNS, ROWS, SHIPS, PLACEMENT_EXAMPLE,
  hitsTaken, isFleetSunk, isSunk, parsePlacements, scoreFor,
} from './game.js'

function App() {
  return (
    <>
      <h1>Welcome to Battleship!</h1>
    </>
  )
}

// Full-screen overlay
function Overlay({ label, buttonLabel, onDismiss, children }) {
  return (
    <div className="overlay">
      <div className="overlay_panel" role="dialog" aria-model="true" aria-label={label}>
        {children}
        <button type="button" className="button" onClick={onDismiss} autoFocus>
          {buttonLabel}
        </button>
      </div>
    </div>
  )
}

// SETUP

function SetupForm({ playerNumber, isFinalPlayer, takenNames, onReady }) {
  const [name, setName] = useState('')
  const [placements, setPlacements] = useState('')
  const [error, setError] = useState(null)

  function handleSubmit(event) {
    event.preventDefault()
    const trimmedName = name.trim()
    if (!trimmedName) {
      setError('Enter a name for this player.')
      return
    }
    if (takenNames.some((taken) => taken.toLowerCase() === trimmedName.toLowerCase())) {
      setError('The two players need different names.')
      return
    }

    const parsed = parsePlacements(placements)
    if (parsed.error) {
      setError(parsed.error)
      return
    }

    onReady({ name: trimmedName, fleet: parsed.fleet, shots: {} })
  }

  return (
    <form className="panel setup" onSubmit={handleSubmit} noValidate>
      <h2 className="panel__title">Player {playerNumber}</h2>
      <p className="setup__brief">
        Each fleet has an aircraft carrier over 5 squares, a battleship over 4, and a submarine over 3. Name each ship by its letter and give its two end squares, separated by semicolons.
      </p>
      <div className="field">
        <label className="field__label" htmlFor="setup-name">Player name</label>
        <input className="field__inmput" id="setup-name" value={name} onChange={(event) => setName(event.target.value)} autoComplete='off' />
      </div>
      <div className="field">
        <label className="field__label" htmlFor="setup-placements">Ship placements</label>
        <input className="field__input field__input--code" id="setup-placements" value={placements} onChange={(event) => setPlacements(event.target.value)} placeholder={PLACEMENT_EXAMPLE} autoComplete="off" spellCheck="false" />
        <p className="field__hint">Ships may run across a row or down a column.</p>
      </div>

      {error ? (
        <p className="notice" role="alert">{error}</p>
      ) : null}

      <button type="submit" className="button">{isFinalPlayer ? 'Start game' : 'Continue'}</button>
    </form>
  )
}

// BOARDS

function shotClass(result) {
  if (result === 'hit') return 'cell--hit'
  if (result === 'miss') return 'cell--miss'
  return null
}

function ColumnHeaders() {
  return (
    <div className="grid__row" role="row">
      <span className="cell cell--axis" role="columnheader" />
      {COLUMNS.map((column) => (<span className="cell cell--axis" role="columnheader" key={column}>{column}</span>))}
    </div>
  )
}

// The current player's board: theier ships, plus whatever has been fired at them.
function FleetBoard9({ owner, fleet, shots }) {
  const headingId = 'fleet-heading'

  return (
    <section className="board">
      <h2 className="board__title" id={headingId}>{owner}&apos;s ships</h2>
      <div className="grid" role="grid" aria-labelledby={headingId}>
        <ColumnHeaders />
        {ROWS.map((row) => (
          <div className="grid__row" role="row" key={row}>
            <span className="cell cell--axis" role="rowheader">{row}</span>
            {COLUMNS.map((column) => {
              const square = `${column}${row}`
              const shipKey = fleet[square]
              const className = ['cell', 'cell--water', shotClass(shots[square])].filter(Boolean).join(' ')

              return (
                <span className={className} role="gridcell" aria-label={square} key={square}>{shipKey ?? ''}</span>
              )
            })}
          </div>
        ))}
      </div>
    </section>
  )
}

// The current player's view of the opponents board and the shots they have taken.
function TargetBoard({ owner, shots, onFire }) {
  const headingId = 'target-heading'

  return (
    <section className="board">
      <h2 className="board__title" id={headingId}>owner&apos;s enemy waters</h2>
      <div className="grid" role="grid" aria-labelledby={headingId}>
        <ColumnHeaders />
        {ROWS.map((row) => (
          <div className="grid__row" role="row" key={row}>
            <span className="cell cell--axis" role="rowheader">{row}</span>
            {COLUMNS.map((column) => {
              const square = `${column}${row}`
              const result = shots[square]
              const className = ['cell', 'cell--water', result ? shotClass(result) : 'cell--interactive'].join(' ')

              return (
                <span className="cell-shell" role="gridcell" key={square}>
                  <button type="button" className={className} aria-label={`Fire at ${square}`} onClick={() => onFire(square)} />
                </span>
              )
            })}
          </div>
        ))}
      </div>
    </section>
  )
}

// SCOREBOARD
function Scoreboard({ players, winnerIndex, onRestart }) {
  return (
    <section className="panel scoreboard">
      <h2 className="panel__title" id="game-ver-heading">Game over</h2>
      <p className="scoreboard__note">One fleet has been sunk square by square. Final scores start at 24 and drop 2 points for every hit taken.</p>

      <table className="scores">
        <tbody>
          <tr>
            <th scope="col">Player</th>
            <th scope="col">Hits taken</th>
            <th scope="col">Score</th>
            <th scope="col">Outcome</th>
          </tr>
          {players.map((player, index) => (
            <tr className={index === winnerIndex ? 'scores__row--winner' : undefined} key={player.name}>
              <td>{player.name}</td>
              <td>{hitsTaken(player.shots)}</td>
              <td>{scoreFor(player.shots)}</td>
              <td>{index === winnerIndex ? 'Winner' : 'Fleet lost'}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <button type="button" className="button" onClick={onRestart}>Play again</button>
    </section>
  )
}

export default function App() {
  const [phase, setPhase] = useState('setup')
  const [players, setPlayers] = useState([])
  const [current, setCurrent] = useState(0)
  const [overlay, setOverlay] = useState(null)
  const attacker = players[current]
  const defender = players[1 - current]

  function addPlayer(player) {
    const next = [...players, player]
    setPlayers(next)
    if (next.length === 2) {
      setCurrent(0)
      setPhase('handoff')
    }
  }

  function handleFire(square) {
    if (defender.shots[square]) {
      setOverlay({
        kind: 'invalid',
        label: 'Invalid selection',
        lines: [`You already fired at ${square}. Choose a square you have not tried yet.`],
        buttonLabel: 'Try again'
      })
      return
    }


    const shipKey = defender.fleet[square]
    const isHit = Boolean(shipKey)
    const shots = { ...defender.shots, [square]: isHit ? 'hit' : 'miss' }

    setPlayers(players.map((player, index) => (index === current ? player : { ...player, shots })))

    const sankShip = isHit && isSunk(defender.fleet, shots, shipKey)
    const fleetDown = isFleetSunk(defender.fleet, shots)
    const lines = [isHit ? `Hit at ${square}.` : `Miss at ${square}.`]

    if (sankShip) {
      lines.push(`${defender.name}'s ${SHIPS[shipKey].name} is sun.`)
    }
    if (fleetDown) {
      lines.push(`${attacker.name} wins - every ship in ${defender.name}'s fleet is gone.`)
    }

    setOverlay({
      kind: 'result',
      label: fleetDown ? 'Game over' : isHit ? 'Hit' : 'Miss',
      lines,
      buttonLabel: fleetDown ? 'Show scores' : 'End turn',
      fleetDown,
    })
  }

  function dismissOverlay() {
    if (overlay.kind === 'invalid') {
      setOverlay(null)
      return
    }

    setOverlay(null)
    if (overlay.fleetDown) {
      setPhase('over')
    } else {
      setCurrent(1 - current)
      setPhase('handoff')
    }
  }

  function restart() {
    setPlayers([])
    setCurrent(0)
    setOverlay(null)
    setPhase('setup')
  }

  const loserIndex = players.findIndex((player) => isFleetSunk(player.fleet, player.shots))

  return (
    <div className="app">
      <header className="masthead">
        <h1 className="masthead__title">Battleship</h1>
        {phase === 'firing' ? (<p classname="masthead__status">{attacker.name} is firing on {defender.name}.</p>) : null}
      </header>

      <main className="stage">
        {phase === 'setup' ? (<SetupForm key={players.length} playerNumber={players.length + 1} isFinalPlayer={players.length === 1} takenNames={players.map((player) => player.name)} onReady={addPlayer}/>) : null}
        {phase === 'handoff' ? (<div className="panel curtain"><p>The baords stay hidden while the laptop changes hands.</p></div>) : null}
        {phase === 'firing' ? (<div className="boards">
            <FleetBoard owner ={attacker.name} fleet={attacker.fleet} shots={attacker.shots}/>
            <FleetBoard owner ={attacker.name} shots={defender.shots} onFire={handleFire}/>
          </div>) : null}
        {phase === 'over' ? (<Scoreboard players={players} winnerIndex={1 - loserIndex} onRestart={restart}/>) : null}
      </main>

      {phase === 'handoff' ? (
        <Overlay label={`Click OK to begin ${attacker.name}'s turn`} buttonLabel="OK" onDismiss={() => setPhase('firing')}>
          <h2 className="overlay__title">{attacker.name}&apos;s turn</h2>
          <p className="overlay__line">Hand the laptop over, then click OK.</p>
        </Overlay>
      ) : null}

      {overlay ? (
        <Overlay label={overlay.label} buttonLabel={overlay.buttonLabel} onDismiss={dismissOverlay}>
          <h2 className="overlay__title">{overlay.label}</h2>
          {overlay.lines.map((line) => (<p className="overlay__line" key={line}>{line}</p>))}
        </Overlay>
      ) : null}
    </div>
  )

}
