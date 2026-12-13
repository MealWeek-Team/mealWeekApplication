# mealWeekApplication

# Local device initialization instruction 
git clone https://github.com/MealWeek-Team/mealWeekApplication.git

cd mealWeekApplication

# Backend dependencies setup
cd backend

npm install

npm run dev

# Frontend dependencies setup
cd frontend 

npm install

npm run dev


".env.example" represents how ".env" file should look like.

## Admin access

The admin signs in with the email and password configured in `backend/.env`; Google sign-in is not required. Set `ADMIN_NAME`, `ADMIN_EMAIL` and `ADMIN_PASSWORD` there (`ADMIN_PASSWORD` must be at least 12 characters), then run from the `backend` directory:

```sh
npm run bootstrap:admin
```

This explicitly run script creates the local admin account or updates the configured local account's password and role. It refuses to modify an account already linked to Google. Admin API routes still require a valid JWT and the admin role.

Ingredient merging uses MongoDB transactions, so the MongoDB deployment must support transactions (for example, MongoDB Atlas or a replica set).
