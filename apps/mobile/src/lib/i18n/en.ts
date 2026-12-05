/**
 * English UI strings — the fallback dictionary.
 *
 * Conventions:
 * - Keys are flat, dot-free snake_case; group by screen/prefix, not by type.
 * - `{{name}}` placeholders are interpolated at runtime — never concatenate
 *   translated fragments, word order differs across languages.
 * - Missing keys in other languages fall back to the English string, so a
 *   partial translation never breaks the UI.
 */
export const en = {
  // ---- shared chrome ----
  "shared.back": "Back",
  "shared.close": "Close",
  "shared.cancel": "Cancel",
  "shared.continue": "Continue",
  "shared.done": "Done",
  "shared.save": "Save",
  "shared.search": "Search",

  // ---- language ----
  "language.title": "Language",
  "language.english": "English",
  "language.french": "Français",
  "language.pidgin": "Pidgin",

  // ---- home ----
  "home.search_placeholder": "Search Hybreed",

  // ---- cart ----
  "cart.select_items_first": "Select items first",
  "cart.signin_favorites": "Sign in to save favorites",
  "cart.saved_favorites": "Saved to favorites",
  "cart.removed_favorites": "Removed from favorites",
  "cart.favorites_error": "Could not update favorites",
  "cart.share_intro": "My Hybreed cart:",
  "cart.share_total": "Total:",
  "cart.suggest_title": "You may like these items",
  "cart.select_address": "Select address",
  "cart.all": "All",
  "cart.select_all": "Select all items",
  "cart.select_item": "Select {{title}}",
  "cart.item_fallback": "Item",
  "cart.empty_title": "Cart is empty",
  "cart.empty_sub": "Add items to buy now or keep them here for later",
  "cart.demo_note": "Preview only — sample cart; checkout disabled.",
  "cart.to_checkout": "To checkout · {{count}}",
  "cart.delivery_tomorrow": "Delivery: tomorrow",

  // ---- returns ----
  "returns.title": "Return requests",
  "returns.banner": "Sell your pre-loved items",
  "returns.faq": "FAQ",
  "returns.faq_sub": "What can be returned and how",
  "returns.empty_title": "Your requests will appear here",
  "returns.empty_sub": "Select an item you want to return",
  "returns.cta": "Request return",
  "returns.picker_title": "Item you want to return",
  "returns.picker_search": "Type name, item no, or HB sticker,…",
  "returns.picker_empty": "No purchased items yet",
  "returns.picker_no_match": "No items match your search",
  "returns.reason_title": "Select reason",
  "returns.reason_heading": "Reason for return",
  "returns.not_expected": "Not as expected",
  "returns.not_expected_body":
    "If the item arrived as described but simply isn't what you hoped for, you can't send it back — but you can list it on resale and earn your money back that way.",
  "returns.sell_secondhand": "Or sell it now as second hand",
  "returns.reason_defective": "Defective",
  "returns.reason_wrong": "Wrong or incomplete",
  "returns.reason_damaged": "Used or damaged",
  "returns.gate_reason":
    "Return requests are tied to your orders, so we need your WhatsApp number first.",
  "returns.faq_q1": "What can be returned?",
  "returns.faq_a1":
    "Items that arrive damaged, defective, or not as described can be returned. Unused items in their original condition may also be eligible within the return window shown on your order.",
  "returns.faq_q2": "How do I request a return?",
  "returns.faq_a2":
    "Open this page, tap “Request return”, pick the order and item, then tell us what went wrong. Our team reviews every request and coordinates pickup with you.",
  "returns.faq_q3": "When do I get my money back?",
  "returns.faq_a3":
    "Once we receive and inspect the item, approved refunds are sent back to your Hybreed wallet or original payment method. Processing times vary by seller and payment route.",

  // ---- checkout ----
  "checkout.title": "Checkout",
  "checkout.empty_title": "Your cart is empty",
  "checkout.continue_shopping": "Continue shopping",
  "checkout.item": "item",
  "checkout.items": "items",
  "checkout.home_delivery": "Home Delivery",
  "checkout.pickup_point": "Pickup Point",
  "checkout.select_pickup": "Select a pickup point",
  "checkout.delivery_address": "Delivery address",
  "checkout.change": "Change",
  "checkout.add": "Add",
  "checkout.select_address": "Select delivery address",
  "checkout.guest_note":
    "Your name + WhatsApp number create your account - we will text you a code to verify.",
  "checkout.priority_order": "Priority Order",
  "checkout.priority_sub": "Special attention to your order for 500frs",
  "checkout.expected_delivery": "Expected delivery: {{eta}}",
  "checkout.select_addr_eta": "Select an address to see the delivery date",
  "checkout.pay_small_small": "Pay Small Small",
  "checkout.pss_sub": "Split payment in parts",
  "checkout.every_week": "Every week",
  "checkout.every_weeks": "Every {{count}} weeks",
  "checkout.every_days": "Every {{count}} days",
  "checkout.first_payment": "First payment: {{amount}}",
  "checkout.then_payments": "Then {{count}} payments {{amount}} each",
  "checkout.payment_method": "Payment method",
  "checkout.choose_payment_hint": "Choose how you want to pay.",
  "checkout.top_up_pay": "Top up & pay",
  "checkout.mobile_money": "Mobile Money",
  "checkout.promo_applied": "{{code}} · applied",
  "checkout.promo_code": "Promo code",
  "checkout.enter_promo": "Enter promo code",
  "checkout.redeem": "Redeem",
  "checkout.invalid_code": "Invalid code",
  "checkout.total": "Total",
  "checkout.discounts": "Discounts",
  "checkout.my_discount": "My Discount",
  "checkout.wallet_discount": "HB wallet discount",
  "checkout.delivery_fee": "Delivery fee",
  "checkout.terms": "I agree to the Hybreed Terms of Use and the return rules",
  "checkout.select_delivery": "Select delivery",
  "checkout.choose_payment": "Choose a payment method",
  "checkout.accept_terms": "Accept the terms",
  "checkout.place_order": "Place Order · {{total}}",
  "checkout.gate_reason": "Verify your WhatsApp number to place this order.",
  "checkout.success_title": "Order placed",
  "checkout.pending_title": "Complete your payment",
  "checkout.success_sub": "Thank you! Your order has been received.",
  "checkout.pending_sub":
    "Your order is reserved. Finish the Mobile Money payment to confirm it.",
  "checkout.order_ref": "Order {{ref}}",
  "checkout.open_payment_page": "Open payment page",
  "checkout.pay_later": "I'll pay later",
  "checkout.back_to_shopping": "Back to shopping",
  "checkout.err_order": "Could not place the order",
  "checkout.err_payment": "Could not set the payment method",
  "checkout.err_guest_fields":
    "Add your name and WhatsApp number in the address section",
  "checkout.new_address": "New address",
  "checkout.current_selection": "Current selection",
  "checkout.add_new_address": "Add a new address",
  "checkout.no_addresses":
    "No saved addresses — add one to see delivery options.",
  "checkout.full_name": "Full name",
  "checkout.phone_whatsapp": "Phone / WhatsApp",
  "checkout.address_label": "Address",
  "checkout.city": "City",
  "checkout.region": "Region",
  "checkout.email_optional": "Email (optional)",
  "checkout.ph_name": "e.g. Amina Njoya",
  "checkout.ph_address": "Street, quarter, landmark",
  "checkout.ph_city": "e.g. Buea",
  "checkout.ph_region": "e.g. South West",
  "checkout.save_address": "Save address",
  "checkout.err_required": "Name, phone, address and city are required",
  "checkout.err_save_address": "Could not save the address",
  "checkout.err_use_address": "Could not use this address",
} as const;

export type TranslationKey = keyof typeof en;
