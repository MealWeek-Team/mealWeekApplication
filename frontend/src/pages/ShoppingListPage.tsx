import { useEffect, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { generateShoppingList, type ShoppingList } from '../api/shoppingList'
import { formatWeekRange, fromIsoDate } from '../utils/week'

export default function ShoppingListPage() {
     const [searchParams] = useSearchParams()
     const weekStart = searchParams.get('weekStart')  

     const [list, setList] = useState<ShoppingList | null>(null)
     const [loading, setLoading] = useState(true)
     const [error, setError] = useState('')

     useEffect(() => {
          if (!weekStart) return

          generateShoppingList(weekStart)
               .then((l) => {
                    setList(l)
                    setLoading(false)
               })
               .catch((err) => {
                    setError(err.message || 'Failed to generate shopping list')
                    setLoading(false)
               })
     }, [weekStart])

     if (!weekStart) {
          return <p>Open the Planner and click Generate shopping list</p>
     }

     if (loading) {
          return <p>Loading...</p>
     }

     if (error) {
          return (
               <p role='alert' className='error'>{error}</p>
          )
     }
     if (!list) return null

     return (
          <div>
               <h1>Shopping list</h1>
               <p className='muted'>Generated from the plan for {formatWeekRange(fromIsoDate(list.weekStart))}</p>

               <ul className='recipe-list'>
                    {list.items.map((item) => (
                         <li key={item.ingredientId} className='card recipe-card'>
                              <span>{item.name}</span>
                              <span>{item.quantity}  {item.unit}</span>
                         </li>

                    ))}
               </ul>

          </div>

     )


}