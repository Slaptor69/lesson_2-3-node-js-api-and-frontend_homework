import { randomUUID } from 'node:crypto'
import { countIssued, type Loan, type Snapshot } from '../shared/loan.ts'
import { STOCK } from './seed.ts'
import { store } from './store.ts'
import { HttpError } from './http.ts'

export async function listLoans(url: URL): Promise<Snapshot> {
  const statuses = url.searchParams.getAll('status')
  const [status] = statuses
  if (statuses.length > 1 || (status !== undefined && status !== 'all' && status !== 'active' && status !== 'returned')) {
    throw new HttpError(400, 'INVALID_FILTER', 'Укажите один статус: active, returned или all.')
  }

  const loans = await store.list()
  return {
    stock: STOCK,
    loans: status === 'active' || status === 'returned' ? loans.filter(loan => loan.status === status) : loans,
  }
}

export async function createLoan(body: unknown): Promise<Loan> {
  if (typeof body !== 'object' || body === null || Array.isArray(body)
    || !('borrower' in body) || !('quantity' in body)) {
    throw new HttpError(400, 'INVALID_INPUT', 'Укажите получателя и количество микрофонов.')
  }

  const { borrower, quantity } = body
  if (typeof borrower !== 'string' || borrower.trim() === ''
    || typeof quantity !== 'number' || !Number.isInteger(quantity) || quantity < 1 || quantity > 3) {
    throw new HttpError(400, 'INVALID_INPUT', 'Укажите имя и целое количество микрофонов от 1 до 3.')
  }

  return store.edit(draft => {
    if (quantity > STOCK - countIssued(draft)) {
      throw new HttpError(409, 'NOT_ENOUGH_STOCK', 'Столько свободных микрофонов сейчас нет.')
    }

    const loan: Loan = { id: randomUUID(), borrower: borrower.trim(), quantity, status: 'active' }
    draft.push(loan)
    return loan
  })
}

export async function returnLoan(id: string, body: unknown): Promise<Loan> {
  if (typeof body !== 'object' || body === null || Array.isArray(body)
    || !('status' in body) || body.status !== 'returned') {
    throw new HttpError(400, 'INVALID_RETURN', 'Для возврата укажите статус returned.')
  }

  return store.edit(draft => {
    const loan = draft.find(row => row.id === id)
    if (!loan) throw new HttpError(404, 'NOT_FOUND', 'Выдача не найдена.')

    loan.status = 'returned'
    return loan
  })
}

