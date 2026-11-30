# Backend operations

## Meal plan index and servings migration

Before deploying the support for multiple recipes in a meal slot, run:

```powershell
npm run migrate:meal-plan-index
```

Run it from the `backend` directory with `DB_URL` configured. It replaces the old
unique index that allowed only one recipe per user/day/slot, creates the
user/day/slot/recipe unique index, and initializes existing recipe and meal-plan
servings to `1`.
