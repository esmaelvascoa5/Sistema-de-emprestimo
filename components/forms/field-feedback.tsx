'use client'

import { useEffect } from 'react'

type Field = HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement

function message(field: Field): string {
  const v = field.validity
  if (v.badInput) return 'Introduza um número válido.'
  if (v.valueMissing) return field instanceof HTMLSelectElement ? 'Selecione uma opção.' : 'Preencha este campo.'
  if (v.typeMismatch && field instanceof HTMLInputElement && field.type === 'email') return 'Introduza um endereço de email válido.'
  if (v.typeMismatch) return 'Introduza um valor no formato indicado.'
  if (v.rangeUnderflow) return 'O valor mínimo permitido é ' + field.getAttribute('min') + '.'
  if (v.rangeOverflow) return 'O valor máximo permitido é ' + field.getAttribute('max') + '.'
  if (v.stepMismatch) return 'Introduza um valor com o incremento permitido (' + field.getAttribute('step') + ').'
  if (v.tooShort && !(field instanceof HTMLSelectElement)) return 'Introduza pelo menos ' + field.minLength + ' caracteres.'
  if (v.tooLong && !(field instanceof HTMLSelectElement)) return 'O máximo permitido é ' + field.maxLength + ' caracteres.'
  if (v.patternMismatch) return field.getAttribute('title') || 'Respeite o formato indicado para este campo.'
  return 'Verifique o valor deste campo.'
}

export function FieldFeedback() {
  useEffect(() => {
    const messages = new Map<Field, { node: HTMLElement; described: string | null; invalid: string | null }>()
    let sequence = 0
    function fieldOf(event: Event): Field | null {
      const target = event.target
      return target instanceof HTMLInputElement || target instanceof HTMLSelectElement || target instanceof HTMLTextAreaElement ? target : null
    }
    function clear(field: Field) {
      const entry = messages.get(field)
      if (!entry) return
      entry.node.remove()
      if (entry.described === null) field.removeAttribute('aria-describedby')
      else field.setAttribute('aria-describedby', entry.described)
      if (entry.invalid === null) field.removeAttribute('aria-invalid')
      else field.setAttribute('aria-invalid', entry.invalid)
      messages.delete(field)
    }
    function show(field: Field) {
      if (!field.form || field.form.noValidate || field.validity.valid) { clear(field); return }
      const existing = messages.get(field)
      if (existing) { existing.node.textContent = message(field); return }
      const node = document.createElement('span')
      node.id = 'field-feedback-' + (++sequence)
      node.className = 'block text-sm text-destructive'
      node.setAttribute('role', 'alert')
      node.textContent = message(field)
      const described = field.getAttribute('aria-describedby')
      const invalid = field.getAttribute('aria-invalid')
      field.insertAdjacentElement('afterend', node)
      field.setAttribute('aria-invalid', 'true')
      field.setAttribute('aria-describedby', [described, node.id].filter(Boolean).join(' '))
      messages.set(field, { node, described, invalid })
    }
    function invalid(event: Event) {
      const field = fieldOf(event)
      if (field && !field.form?.noValidate) show(field)
    }
    function blur(event: Event) {
      const field = fieldOf(event)
      if (field && field.willValidate && !field.validity.valid) show(field)
    }
    function edit(event: Event) {
      const field = fieldOf(event)
      if (field && messages.has(field)) show(field)
    }
    document.addEventListener('invalid', invalid, true)
    document.addEventListener('focusout', blur, true)
    document.addEventListener('input', edit, true)
    document.addEventListener('change', edit, true)
    const observer = new MutationObserver(() => {
      if (!messages.size) return
      for (const field of messages.keys()) if (!field.isConnected) clear(field)
    })
    observer.observe(document.body, { childList: true, subtree: true })
    return () => {
      observer.disconnect()
      document.removeEventListener('invalid', invalid, true)
      document.removeEventListener('focusout', blur, true)
      document.removeEventListener('input', edit, true)
      document.removeEventListener('change', edit, true)
      for (const field of messages.keys()) clear(field)
    }
  }, [])
  return null
}
