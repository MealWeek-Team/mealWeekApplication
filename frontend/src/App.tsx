import RecipeSearch from './components/RecipeSearch'
import { recipes } from './recipes'
import './App.css'

function App() {
  return (
    <main>
      <header>
        <h1>MealWeek</h1>
        <p>Discover recipes for your weekly meal plan.</p>
      </header>

      <RecipeSearch recipes={recipes} />
    </main>
  )
}

export default App