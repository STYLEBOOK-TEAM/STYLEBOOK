/**
 * The privacy policy and terms shown in the app (Settings). The same words are served as web
 * pages by the server at /privacy and /terms, which is the link the app stores ask for.
 * Change both together.
 */
export type LegalDoc = { title: string; updated: string; intro: string; sections: { heading: string; paragraphs: string[] }[] };

export const PRIVACY: LegalDoc = {
  "title": "Privacy policy",
  "updated": "24 December 2026",
  "intro": "StyleBook helps people in Ghana find and book barbers, hair salons, spas, nail and makeup studios. This page explains what information the app keeps, why, and what you can do about it. StyleBook is a student project that is still being tested.",
  "sections": [
    {
      "heading": "What we keep about you",
      "paragraphs": [
        "Your account: your name, email address, phone number and password. Your password is stored scrambled (hashed), so nobody can read it, including us.",
        "If you book: the shop, service, stylist, date and time of each booking, whether it was paid, and how (cash, mobile money or card) as recorded by the shop.",
        "If you take part: shops you save, reviews you write and any photo you add to them, likes and comments on posts.",
        "If you own a shop: your shop's name, type, description, town, directions, opening hours, services and prices, stylists' names, logo, cover photo, gallery photos, posts and promotions. If you tap \"Set location\", the shop's map position.",
        "For notifications: a code that lets us send notifications to your phone, and your notification settings."
      ]
    },
    {
      "heading": "Your location",
      "paragraphs": [
        "The app only uses your phone's location when you tap \"Near me\" to find shops close to you. It is used for that search and is not saved to your account."
      ]
    },
    {
      "heading": "Why we keep it",
      "paragraphs": [
        "To run your account and log you in, to make and manage bookings, to show shops their bookings and customers' names and phone numbers for those bookings, to show reviews and posts, and to send you booking codes, reminders and updates.",
        "We do not sell your information, show you adverts, or share it with advertisers."
      ]
    },
    {
      "heading": "Who else handles it",
      "paragraphs": [
        "Shops you book with see your name, phone number and booking details, so they can serve you.",
        "Everyone using StyleBook can see shop pages, posts, reviews and comments (shown with your first name and the first letter of your surname) and the photos added to them.",
        "We use these services to run StyleBook: Render (runs the StyleBook server), Neon (stores the database) and Brevo (sends emails). Render and Neon keep StyleBook's data on computers in the United States; Brevo is based in France."
      ]
    },
    {
      "heading": "How long we keep it",
      "paragraphs": [
        "We keep your information while you have an account. When you delete your account, your reviews, saved shops, likes, comments, notifications and notification settings are removed, your upcoming bookings are cancelled, and your name, email and phone are wiped. Past bookings stay in the shop's records without your details. If you own a shop, it is taken off StyleBook."
      ]
    },
    {
      "heading": "Your choices and rights",
      "paragraphs": [
        "You can change your details in the app, turn notifications on or off in Settings, and delete your account at any time: in the app under Settings, then \"Delete my account\", or on the web at the StyleBook server's /account/delete page.",
        "You can ask to see or correct the information we hold about you. We aim to follow Ghana's Data Protection Act, 2012 (Act 843)."
      ]
    },
    {
      "heading": "Keeping it safe",
      "paragraphs": [
        "Information travels between the app and the server over an encrypted connection, passwords are stored scrambled, and your login on the phone expires after 30 days."
      ]
    },
    {
      "heading": "Children",
      "paragraphs": [
        "StyleBook is not meant for children under 13. If a parent finds that a child has made an account, they can delete it in the app or on the web page above."
      ]
    },
    {
      "heading": "Changes and contact",
      "paragraphs": [
        "If this policy changes, the date at the top changes too, and important changes will be shown in the app.",
        "Questions, or want to see, correct or delete your information? Email stylebookghana@gmail.com."
      ]
    }
  ]
};

export const TERMS: LegalDoc = {
  "title": "Terms and conditions",
  "updated": "24 December 2026",
  "intro": "These terms apply when you use StyleBook. By creating an account or tapping Get started, you agree to them. StyleBook is a student project that is still being tested.",
  "sections": [
    {
      "heading": "What StyleBook is",
      "paragraphs": [
        "StyleBook lets customers find shops and book appointments, and lets shop owners show their work and manage bookings. StyleBook does not provide the services itself. Each shop is responsible for its own services, prices, opening hours and the way it treats customers."
      ]
    },
    {
      "heading": "Your account",
      "paragraphs": [
        "Give your real name and a phone number and email you use. Keep your password private. You are responsible for what happens in your account. You can delete your account at any time in Settings."
      ]
    },
    {
      "heading": "Bookings and payment",
      "paragraphs": [
        "A booking is a request until the shop confirms it, or until it is confirmed automatically. Shops can cancel bookings they cannot keep. If you cannot make it, cancel in the app as early as you can.",
        "You pay the shop directly, in cash or by mobile money, unless the app clearly shows another way. Prices are set by each shop."
      ]
    },
    {
      "heading": "Reviews, posts and photos",
      "paragraphs": [
        "Reviews must be honest and about a visit you really made. Do not post anything abusive, hateful, sexual, false or that shares someone else's private information.",
        "Only upload photos you took yourself or have permission to use. By uploading, you let StyleBook show them in the app. StyleBook may remove content that breaks these rules."
      ]
    },
    {
      "heading": "Shop owners",
      "paragraphs": [
        "Your shop's details, prices and opening hours must be accurate and kept up to date. Respond to bookings, and treat customers' names and phone numbers as private: use them only for their bookings.",
        "Pro and Enterprise plans are being tested. No money is charged for them yet. Before any plan costs money, the price and how to cancel will be shown clearly before you pay."
      ]
    },
    {
      "heading": "Not allowed",
      "paragraphs": [
        "Fake bookings or reviews, pretending to be someone else, trying to break into accounts or the system, collecting other people's information, or using StyleBook for anything illegal."
      ]
    },
    {
      "heading": "Ending use",
      "paragraphs": [
        "You can stop using StyleBook and delete your account at any time. StyleBook may suspend accounts or hide shops that break these terms."
      ]
    },
    {
      "heading": "Limits",
      "paragraphs": [
        "StyleBook is still being tested and may sometimes be slow or unavailable. It is provided as it is. StyleBook is not responsible for the services shops provide, or for disagreements between customers and shops, but we will help where we can."
      ]
    },
    {
      "heading": "Changes and law",
      "paragraphs": [
        "These terms may change; the date at the top will change too. These terms are governed by the laws of Ghana.",
        "Questions about these terms? Email stylebookghana@gmail.com."
      ]
    }
  ]
};

