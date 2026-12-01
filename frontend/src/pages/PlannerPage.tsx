import { startOfWeek, formatWeekRange, weekDays, toIsoDate, addDays } from '../utils/week'
import { Fragment, useState, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { useAuth } from '../auth/useAuth.ts';
import { SLOTS, addMeal, listMealPlans, removeMeal, replaceMeal, type MealPlan, type MealSlot, type RecipeSummary } from '../api/mealPlans'
import { listMyRecipes, type Recipe } from '../api/recipes';

const SLOT_LABELS = { breakfast: 'Breakfast', lunch: 'Lunch', dinner: 'Dinner' }

export default function PlannerPage() {
     const { user } = useAuth()
     const [weekStart, setWeekStart] = useState(() => startOfWeek(new Date()))
     const [meals, setMeals] = useState<MealPlan[]>([])
     const [editing, setEditing] = useState<{ date: string; slot: MealSlot; mealId?: string } | null>(null)
     const [recipes, setRecipes] = useState<Recipe[]>([])
     const [selectedRecipeId, setSelectedRecipeId] = useState<string>('')
     const [error, setError] = useState<string | null>(null)
     const [saving, setSaving] = useState(false)

     useEffect(() => {
          const from = toIsoDate(weekStart)
          const to = toIsoDate(addDays(weekStart, 6))
          listMealPlans(from, to)
               .then((data) => setMeals(data))
               .catch(() => setError('Failed to load meal plans'))
     }, [weekStart])

     useEffect(() => {
          if (!user) return
          listMyRecipes(user.id)
               .then((data) => setRecipes(data))
               .catch(() => setError('Failed to load recipes'))
     }, [user])

     function findMeal(date: string, slot: MealSlot) {
          return meals.find((m) => m.date === date && m.mealSlot === slot)
     }

     function startEditing(date: string, slot: MealSlot, meal?: MealPlan) {
          setError(null)
          if (meal) {
               // Replace: remember which meal we change and preselect its current recipe
               setEditing({ date, slot, mealId: meal._id })
               setSelectedRecipeId(meal.recipe._id)
          } else {
               // Add: no meal yet, preselect the first recipe
               setEditing({ date, slot })
               setSelectedRecipeId(recipes[0] ? String(recipes[0].id) : '')
          }
     }
     
     async function handleSave() {
          setError(null)
          if (editing === null) return
          const recipe = recipes.find((r) => String(r.id) === selectedRecipeId)
          if (!recipe) return
          const summary: RecipeSummary = { _id: String(recipe.id), name: recipe.name }
          setSaving(true)
          try {
               if (editing.mealId) {
                    const mealId = editing.mealId
                    const updated = await replaceMeal(mealId, summary)
                    setMeals((prev) => prev.map((m) => (m._id === mealId ? updated : m)))
               } else {
                    const newMeal = await addMeal(editing.date, editing.slot, summary)
                    setMeals((prev) => [...prev, newMeal])
               }
               setEditing(null)
          } catch (err) {
               setError(err instanceof Error ? err.message : 'Failed to save meal')
          } finally {
               setSaving(false)
          }
     }

     async function handleRemove(meal: MealPlan) {
          if (!window.confirm(`Remove ${meal.recipe.name}?`)) return
          setError(null)
          try {
               await removeMeal(meal._id)
               setMeals((prev) => prev.filter((m) => m._id !== meal._id))
          } catch (err) {
               setError(err instanceof Error ? err.message : 'Failed to remove meal')
          }
     }

     function handleCancel() {
          setEditing(null)
          setSelectedRecipeId('')
     }
     const days = weekDays(weekStart)
     const navigate = useNavigate()
     function handleGenerate() {
          navigate(`/shopping-list?weekStart=${toIsoDate(weekStart)}`)
     }


     return (
          <>
               <div className="page-header">
                    <div>
                         <h1>Week plan</h1>
                         <p className="muted">{formatWeekRange(weekStart)}</p>
                    </div>
                    <div className="actions">
                         <button type="button" className="btn" onClick={() => setWeekStart((p) => addDays(p, -7))}>Previous</button>
                         <button type="button" className="btn" onClick={() => setWeekStart((p) => addDays(p, 7))}>Next</button>
                         <button type="button" className="btn btn-primary" onClick={handleGenerate}>Generate shopping list</button>
                    </div>
               </div>
               {error && <p role="alert" className="error">{error}</p>}

               <div className="card planner-grid">
                    <div />

                    {days.map((day) => (
                         <div
                              key={toIsoDate(day)}
                              className="planner-day"
                         >
                              {day.toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric' })}

                         </div>
                    ))}

                    {SLOTS.map((slot) => (
                         <Fragment key={slot}>
                              <div className="planner-slot-label">{SLOT_LABELS[slot]}</div>
                              {days.map((day) => {
                                   const dateKey = toIsoDate(day)
                                   const meal = findMeal(dateKey, slot)
                                   const isEditing = editing?.date === dateKey && editing?.slot === slot

                                   if (isEditing) {
                                        return (
                                             <div key={dateKey} className="planner-cell planner-cell-filled">
                                                  <select aria-label={`Recipe for ${slot} on ${dateKey}`} value={selectedRecipeId} onChange={(e) => setSelectedRecipeId(e.target.value)}>
                                                       {
                                                            recipes.map((r) => (
                                                                 <option key={r.id} value={String(r.id)}>{r.name}</option>
                                                            ))
                                                       }
                                                  </select>
                                                  <div className="planner-cell-actions">
                                                       <button type='button' disabled={saving} onClick={handleSave}>
                                                            {saving ? 'Saving...' : 'Save'}
                                                       </button>
                                                       <button type='button' onClick={handleCancel}>Cancel</button>
                                                  </div>
                                             </div>
                                        )
                                   }

                                   return meal ? (
                                        <div key={dateKey} className="planner-cell planner-cell-filled">
                                             <span>{meal.recipe.name}</span>
                                             <div className="planner-cell-actions">
                                                  <button type='button' onClick={() => startEditing(dateKey, slot, meal)}>Replace</button>
                                                  <button type='button' onClick={() => handleRemove(meal)}>Remove</button>
                                             </div>
                                        </div>
                                   ) : (
                                        <button type='button'
                                             key={dateKey}
                                             className="planner-cell"
                                             onClick={() => startEditing(dateKey, slot)}>
                                             + Add
                                        </button>
                                   )
                              })}
                         </Fragment>
                    ))}
               </div>


          </>
     )
}