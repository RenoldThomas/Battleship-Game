/**
 * This file is just for the pure rules of Battleship. No React, no DOM, everything here 
 * is just a plain function on its own.
 * 
 * Board coordinates are strings of the form `<column><row>`
 */

export const COLUMNS = ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H', 'I', 'J']
export const ROWS = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10]

export const SHIPS = {
    A: { key: 'A', name: 'aircraft carrier', length: 5 },
    B: { key: 'B', name: 'battleship', length: 4 },
    S: { key: 'S', name: 'submarine', length: 3 }
}

export const FLEET_SIZE = 12
export const PLACEMENT_EXAMPLE = 'A(A1-A5);B(B6-E6);S(H3-J3);'
const ENTRY_PATTERN = /^([ABS])\(([A-J])(10|[1-9])-([A-J])(10|[1-9])\)$/

export function coordinate(column, row) {
    return `${column}${row}`
}

/**
 * Every square between two endpoints, or null if the endpoints are diagonal.
 * @param {*} columnA 
 * @param {*} rowA 
 * @param {*} columnB 
 * @param {*} rowB 
 * @returns squares
 */
function squaresBetween(columnA, rowA, columnB, rowB) {
    const xA = COLUMNS.indexOf(columnA)
    const xB = COLUMNS.indexOf(columnB)
    const squares = []

    if (xA === xB) {
        for (let row = Math.min(rowA, rowB); row <= Math.max(rowA, rowB); row += 1) {
            squares.push(coordinate(columnA, row))
        }

        return squares
    }

    if (rowA === rowB) {
        for (let x = Math.min(xA, xB); x <= Math.max(xA, xB); x += 1) {
            squares.push(coordinate(COLUMNS[x], rowA))
        }

        return squares
    }

    return null
}



/**
 * Turns a placement string into a lookup for a square -> ship key
 * @param {*} input 
 * @returns {fleet} on success, or {error} with a message to show the player.
 */
export function parsePlacements(input) {
    const text = String(input ?? '').trim().toUpperCase()

    if (!text) {
        return { error: `Enter ship placements, for example ${PLACEMENT_EXAMPLE}` }
    }

    const entries = text.split(';').map((entry) => entry.trim()).filter(Boolean)

    if (entries.length !== 3) {
        return { error: `Place all three ships, for example ${PLACEMENT_EXAMPLE}` }
    }

    const fleet = {}
    const placed = new Set()

    for (const entry of entries) {
        const match = ENTRY_PATTERN.exec(entry)
        if (!match) {
            return { error: `Could not read "${entry}". Write each ship as A(A1-A5).` }
        }

        const [, key, columnA, rowA, columnB, rowB] = match
        const ship = SHIPS[key]

        if (placed.has(key)) {
            return { error: `The ${ship.name} is placed twice.` }
        }
        placed.add(key)

        const squares = squaresBetween(columnA, Number(rowA), columnB, Number(rowB))
        if (!squares) {
            return { error: `The ${ship.name} has to sit in one row or one column, not diagonally.`, }
        }

        if (squares.length !== ship.length) {
            return { error: `The ${ship.name} covers ${ship.length} squares, but ${entry} covers ${squares.length}.` }
        }


        for (const square of squares) {
            if (fleet[square]) {
                return { error: `Two ships sit on top of each other at ${square}.` }
            }
            fleet[square] = key
        }
    }
    return { fleet }
}

// Every square occupied by one ship.
export function squaresOf(fleet, shipKey) {
    return Object.keys(fleet).filter((square) => fleet[square] === shipKey)
}

// True once every square of that ship has been hit.
export function isSunk(fleet, shots, shipKey) {
    const squares = squaresOf(fleet, shipKey)
    return squares.length > 0 && squares.every((square) => shots[square] === 'hit')
}

// True once every ship in the fleet is sunk.
export function isFleetSunk(fleet, shots) {
    return Object.keys(fleet).every((square) => shots[square] === 'hit')
}

export function hitsTaken(shots) {
    return Object.values(shots).filter((result) => result === 'hit').length
}

/**
 * Score is 24 minus 2 points per hit taken.
 *
 * The handout also lists -10 / -8 / -6 for a sunk carrier / battleship /
 * submarine, but those are the same numbers as 2 x 5, 2 x 4 and 2 x 3 — the
 * per-hit deduction a fully destroyed ship already produces, not an extra
 * penalty on top. The worked example confirms it: a player who lost a
 * submarine (3 hits) and took 1 more hit scores 24 - (2 * 4) = 16, not 10.
 * A fleet is 12 squares, so a wiped-out fleet lands exactly on 0.
 */
export function scoreFor(shots) {
    return 24 - 2 * hitsTaken(shots)
}