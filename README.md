# EventDesk

Software for running an event management business: enquiries, quotations, follow-ups, meetings, payments, vendors and profit per event. It works on phone and laptop, and can be added to the phone home screen like an app.

Built with Next.js 14 (App Router), Tailwind CSS and Supabase.

## Company website

`http://localhost:3000` is the public **company website**: services, events gallery, how we work, enquiry form, contact, WhatsApp button.
- Default photos are free stock photos from Unsplash (Unsplash License, `components/site/images.js`). Replace them with your own event photos on the Website page.
- The enquiry form saves straight into **Enquiries** (source "Website") and adds a follow-up for today.
- Edit texts, the background photo, real event photos, reviews, Google Form link and map on the **Website** page (admin).
- `/login` has **Staff login** and **Admin login** tabs; the website menu and footer link to them.
- After login the app opens at `/dashboard`.

## Logins and access

| | Admin | Employee |
| --- | --- | --- |
| Dashboard | Revenue, profit, money to collect, 6-month chart, recent team activity, team workload | Own tasks, follow-ups, upcoming events, meetings |
| Enquiries | View, add, edit, delete | View, add, edit (no amounts) |
| Quotations | Create, send, delete; see who made and sent each one | Create, edit, send on WhatsApp, mark accepted |
| Team activity log | Yes: who did what and when, counts per person | No |
| Payments, vendor costs, profit, price list editing | Yes | No |
| Tasks | Create, assign to anyone, delete | Create, tick own tasks |
| Follow-ups, calendar, meetings | Yes | Yes |
| Vendors | Add, edit, see dues | View contacts only |
| Team, settings | Yes | No |

Payments, profit, vendor costs and final deal amounts are blocked for employees inside the database itself (Row Level Security), so an employee cannot see prices or revenue even with technical tricks.

- The **first account** that signs up creates the business and becomes **admin**.
- The admin adds employees on the **Team** page with a simple login ID (e.g. `rahul`) and a password. No email address is needed.
- Employees sign in with that login ID and password.

## Quotation format

Quotations follow the Elegance format:
letterhead on every page → **Quotation** → To-block (name, Event, Venue, Date, Pax) → **Particular | Description | Amount** table → **Total** → reference photos.

- **Item library** (Price list → Item library): sections → groups → items. Example: Catering → Breakfast → Idli, Wada, Sambar...
  In a quotation, press **+ Add from item library**, pick the section and group, tick items and **type the heading yourself**
  (e.g. "Breakfast for 300pax:"). Catering groups become one heading with the menu listed under it; decoration-type groups
  add each item as its own line with its own amount. **Load sample library** fills it from the Elegance quotation.
- **Sections** (Catering, Decoration, Light, Sound ...) become the Particular column.
- Each **line** can be Normal, **Bold** or **Bold + underline**, can have more lines under it (menu items), and an amount (or pax × rate).
- Write `**text**` to make part of a line bold. 1st / 2nd / 27th get superscripts automatically.
- **Paste lines** copies a section straight from an old Word quotation; numbers at the end of a line become amounts.
- **Save as package** stores a full quotation as a template to reuse.
- **Reference photos** (Haldi, Sangeet, Entry gate ...) print after the table, starting on a new page.
- Upload the letterhead **header** and **footer** images in Settings for an exact match.
- PDF: open **PDF / Print**, choose **Save as PDF**, and turn on **Background graphics**.

## Setup (about 15 minutes)

### 1. Create the Supabase project
1. Go to https://supabase.com, sign in and create a new project.
2. Open **SQL Editor → New query**, paste everything from `supabase/schema.sql` and press **Run**.
   Running it again later resets all EventDesk data.
   Already set up with real data? Run only the upgrade files you have not run yet (`upgrade-v3.sql` … `upgrade-v11.sql`, in order); they keep everything.
3. Open **Authentication → Sign In / Providers → Email**. For quick testing you can turn off **Confirm email**.
4. Open **Project Settings → API Keys** and copy the **Publishable key** and the **Secret key**. The project URL is in the **Connect** dialog.

### 2. Run it on your laptop
```bash
cp .env.local.example .env.local     # paste the URL, publishable key and secret key
npm install
npm run dev
```
Open http://localhost:3000, create the admin account and enter the business name. Then:
1. **Settings**: upload the letterhead header and footer images; fill in phone, email, Facebook, Instagram.
2. **Team**: add employee logins.
3. **Price list**: press **Load sample list** and edit the prices, or add your own services.
4. **Enquiries**: add the first enquiry, then make a quotation from it.

### 3. Put it online (Vercel)
1. Push this folder to a GitHub repository.
2. On https://vercel.com, import the repository.
3. Add the three environment variables from `.env.local`, including `SUPABASE_SECRET_KEY`.
4. Deploy. In Supabase **Authentication → URL Configuration**, set the **Site URL** to your Vercel address.

### 4. Install on the phone
Open the site in Chrome on the phone → menu → **Add to Home screen**.

## Main flow
1. **New enquiry**: customer and event details. A warning shows if the date is already booked.
2. **+ Quotation** (admin): fill the To-block, add sections and lines, photos.
3. **Send on WhatsApp**: sends a link to the quotation, marks it Sent and adds a follow-up.
4. **New version** keeps the old one when the customer asks for changes.
5. **Customer accepted**: the event becomes Confirmed with its final amount.
6. A **payment plan** is created automatically (50% advance, 30% 15 days before, 20% on the event day). Record each payment; the app shows paid, due soon and overdue instalments.
7. **Receipt PDF** for every payment (numbered RCPT-2026-0001, amount in words, balance), sent on WhatsApp as a link.
8. **Invoice** from the accepted quotation (INV-2026-0001) with payments received and balance due.
9. **Day sheet** for the team on the event day: contacts, schedule, vendors, what we provide, checklist. Print it or open on the phone.
10. Give **tasks** to employees; record **vendor costs**.

## Project structure
```
app/
  page.jsx                 Public company website (home page)
  dashboard/               Dashboard after login (revenue for admin)
  website/                 Admin page to edit the website texts and events gallery
  leads/                   Enquiries list, new, detail (tabs), edit
  quotations/              List, new, editor, print
  share/[token]/           Public quotation page for customers (no login)
  tasks/ team/ account/    Tasks, employee logins, change password
  api/team/route.js        Server route that creates employee logins (uses the secret key)
  followups/ calendar/ payments/ vendors/ services/ settings/ login/
components/                AppShell (navigation + login guard), UI parts, forms, quotation document
lib/                       Supabase client, formatting and helper functions
supabase/schema.sql        Tables, security rules, share function, logo storage
```

## Security
- Every table uses Row Level Security: each business sees only its own data, and employees cannot read money tables.
- The secret key is used only by the server route `app/api/team` to create employee logins. It never reaches the browser.
- Customers see a quotation only through its secret share link. They cannot see anything else.

## Ideas for the next version
- Automatic WhatsApp messages through the WhatsApp Business API
- Online payment links (Razorpay / UPI)
- Invoices after the event
- Reports: enquiries by source, lost reasons, revenue by month

## Event videos on the website (v9)

Run `supabase/upgrade-v9.sql` once. Then in the app open **Website → Event videos → + Add video**:

- **Upload a video**: MP4 or MOV from your phone, up to 50 MB (about 1 minute of phone video). A cover photo is made automatically when the browser can read the video. Very long or 4K clips are better trimmed first, or sent to yourself on WhatsApp, which makes them smaller.
- **Paste a link**: YouTube (including Shorts), Instagram reels/posts or Facebook videos. Best for long wedding films, because they don't use your Supabase storage.

The home page shows a "Watch our celebrations" section (and a Videos menu link) as soon as one video is added. Supabase Free includes 1 GB of file storage in total, about 20 clips of 50 MB, so keep long films on YouTube or Instagram.

## Home page photos come only from your uploads (v10)

Run `supabase/upgrade-v10.sql` once (after v9). Every photo and video on the home page now comes from **Website** in the app. There are no stock photos.

- **Event photos**: add each event you have done (name, category, place, date, a few words) and pick many photos at once from your phone. Photos are resized automatically to about 2000px before upload. The first photo is the cover; use "Make cover" to change it.
- The **first event** in the list is featured near the top of the home page. Use the arrows to change the order.
- The top **arch** fades through your main photo and the event covers.
- **Service cards** use a photo from an event whose category matches (Wedding, Haldi, Mehendi, Sangeet, Reception, Engagement, Birthday, Corporate). Events in the **Catering** category fill the menus section.
- With nothing uploaded yet, the page shows gold arch designs in place of photos, and the event, video and photo-strip sections stay hidden.
