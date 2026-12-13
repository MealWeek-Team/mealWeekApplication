import { useEffect, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { generateShoppingList, type ShoppingList } from '../api/shoppingList'
import { formatWeekRange, fromIsoDate } from '../utils/week'

export default function ShoppingListPage() {
     const [searchParams] = useSearchParams()
     const weekStart = searchParams.get('weekStart')  

     const [result, setResult] = useState<{
          weekStart: string
          list: ShoppingList | null
          error: string
     }>({ weekStart: '', list: null, error: '' })

     useEffect(() => {
          if (!weekStart) return

          let cancelled = false

          generateShoppingList(weekStart)
               .then((l) => {
                    if (cancelled) return
                    setResult({ weekStart, list: l, error: '' })
               })
               .catch((err) => {
                    if (cancelled) return
                    setResult({
                         weekStart,
                         list: null,
                         error: err instanceof Error ? err.message : 'Failed to generate shopping list',
                    })
               })

          return () => {
               cancelled = true
          }
     }, [weekStart])

     if (!weekStart) {
          return <p>Open the Planner and click Generate shopping list</p>
     }

     if (result.weekStart !== weekStart) {
          return <p>Loading...</p>
     }

     if (result.error) {
          return (
               <p role='alert' className='error'>{result.error}</p>
          )
     }
     if (!result.list) return <p>Loading...</p>
     const list = result.list

     return (
          <div>
               <h1>Shopping list</h1>
               <p className='muted'>Generated from the plan for {formatWeekRange(fromIsoDate(list.weekStart))}</p>

               {list.items.length === 0 ? (
                    <p className='muted'>No meals planned for this week.</p>
               ) : (
                    <ul className='recipe-list'>
                         {list.items.map((item) => (
                              <li key={item.ingredientId} className='card recipe-card'>
                                   <span>{item.name}</span>
                                   <span>{item.quantity} {item.unit}</span>
                              </li>
                         ))}
                    </ul>
               )}

          </div>

     )


}