import { pairing } from './pairing'
import { dialog, editor, field, modal, problem } from '../ui/dialog'
import { button, el } from '../ui/dom'

export const openPairing = pairing({ button, el, modal, editor, field, dialog, problem })
