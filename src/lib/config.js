// Business facts and addresses used by the site.

// Backend base URL. Defaults to same-origin ("") so API requests work behind HTTPS
// reverse proxies and on any local port; VITE_API_BASE can override for separate backends.
export const API_BASE = (import.meta.env.VITE_API_BASE ?? "").replace(/\/+$/, "")

export const config = {
  brandName: "Virtual Currency",
  funpayUrl: "https://funpay.com/en/users/4284643/",

  stats: {
    rating: "5.0",
    reviewCount: 96,
    ordersCompleted: "190+",
    repeatCustomerRate: "25%",
  },

  // Anonymous quotes from real customer reviews, translated into English.
  reviews: [
    "Money arrived instantly, I recommend it to everyone",
    "Fast, good price",
    "Very fast, everything is great",
  ],
}
