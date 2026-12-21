// The five ratings a move can have, in a file of its own with no imports, so
// the room server can use them without pulling in anything from the browser
// (`moveGrade` reads the game store's types, which the server cannot check).

export type MoveVerdict = 'brilliant' | 'good' | 'standard' | 'mistake' | 'blunder'
