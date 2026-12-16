// Business facts and addresses used by the site.

// Same-origin API base by default so deployed builds and local preview work on any host/port.
// Can be overridden via VITE_API_BASE when pointing at a separate backend server.
export const API_BASE = import.meta.env.VITE_API_BASE ?? ""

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
