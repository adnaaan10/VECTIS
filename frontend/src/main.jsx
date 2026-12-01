import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { AuthProvider } from './context/AuthContext.jsx'
import { CartProvider } from './context/CartContext.jsx'
import { WishlistProvider } from "./context/WishlistContext.jsx";
import App from './App.jsx'
import "./styles/main.css"

createRoot(document.getElementById('root')).render(
  <StrictMode>
      <AuthProvider>
          <CartProvider>
              <WishlistProvider>
                  <App />
              </WishlistProvider>
          </CartProvider>
      </AuthProvider>
  </StrictMode>
)
