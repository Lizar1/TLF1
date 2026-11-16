// Business facts and addresses used by the site.

export const config = {
  brandName: "Virtual Currency",
  funpayUrl: "https://funpay.com/en/users/4284643/",

  // Address of the backend. It runs on the same computer as this site, on port 8000.
  // It is built from the address the page was opened on, so the "Stay updated" form
  // also works when someone opens the site from another device on the same network.
  apiBaseUrl: `${window.location.protocol}//${window.location.hostname}:8000`,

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
