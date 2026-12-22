import { edit } from './connector'
import { actions, confirmRemoval } from './form'
import { gateway } from './gateway'
import { grantGoogle } from './google'
import { plugins } from './plugins'
import { kind, row, serviceIcon } from './rows'
import { refresh } from '../start'
import { check, dialog, editor, field, modal, notice } from '../ui/dialog'
import { $, button, el } from '../ui/dom'

export const tools = gateway({
  el,
  button,
  row,
  icon: serviceIcon,
  modal,
  editor,
  dialog,
  notice,
  check,
  refresh,
  grant: grantGoogle,
})
export const library = plugins({
  $,
  el,
  button,
  icon: serviceIcon,
  row,
  edit,
  modal,
  editor,
  dialog,
  tools,
  actions,
  field,
  confirmRemoval,
  kind,
})
