# Customer accounts and product promotions

## Promotions (implemented and database-tested)

Admin → Товари → open an existing saved product → Акція на товар.
Choose 1–90% and confirm. All current active variants receive the discount.
The storefront uses these actual prices, so checkout still verifies prices on the server.
To change prices or the set of sizes, end the promotion first. Ending restores the exact original variant prices. Stock, photos and descriptions remain editable.
Promotions are manual; no timer, scheduled expiry or coupon-code support is implied.

## Customer accounts (activation blocked)

/account has a header icon, sign-in/sign-up and a private order history.
The password goes to Supabase Auth through a same-origin server endpoint; admin credentials are separate.
Only provider-confirmed identities may own orders. New orders after sign-in receive a server-supplied UUID. Old guest orders are deliberately not imported by phone or email matching.
Session token is HttpOnly/SameSite=Lax, Secure on HTTPS, at most one hour; re-login is required after expiry. It is not stored in localStorage. Browser logout removes the local cookie; existing access tokens expire at Supabase's configured lifetime.

Required before activation:

1. Existing project → Authentication → Emails → SMTP Settings: configure the owner's approved sender and SMTP credentials in Supabase, never in source control.
2. Authentication → Sign In / Providers: verify email sign-in and mandatory email confirmation.
3. Authentication → URL Configuration: set the approved HTTPS domain and allowed return URLs.
4. Add SUPABASE_PUBLISHABLE_KEY to server settings (existing local copy already added). Never substitute the service-role key.
5. Implement and verify the password-recovery flow with the chosen email templates before production acceptance.
6. In a controlled test, temporarily enable CUSTOMER_ACCOUNTS_ENABLED=true, verify actual registration email, confirmation, login, owner-only order visibility and logout. Verify another account cannot access that order. Keep public checkout independently disabled during QA.
7. Enable for production only after the above tests and publication approval. Current local value remains false.

Migration 014 is already applied to the existing project; do not rerun it blindly.
It was first checked inside a rolled-back transaction. It adds metadata and wraps existing service-only RPCs; it neither enables ordering nor edits real prices.

## Delivery

One city input; branch/postomat type for Nova; official address list plus opt-in map.
Coordinates come from the carrier; offices without coordinates remain available in the list. Map covers loaded results, not an exhaustive country-wide dataset. Map tiles load only after the buyer opens the map.
Ukrposhta city/address/map code is fixture-tested; live acceptance awaits the server bearer credential.
