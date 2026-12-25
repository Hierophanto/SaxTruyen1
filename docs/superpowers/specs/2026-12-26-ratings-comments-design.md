# Series ratings and chapter comments: design

## Why

Today every comment carries its own stars, and the series score is the average of all comments. One person who comments five times counts five times, and there is no way to rate without writing a comment. Comments also exist only for a whole series. Comic sites let each reader rate a series once and discuss each chapter. This brings SaxTruyen in line with that.

## Goals

- **One rating per user per series.** Each logged-in user gives a series 1–5 stars and can change them at any time. The site shows the average of all users' ratings and the number of ratings.
- **Half stars in the average.** An average of 4.3 shows as "4.3" and four and a half stars: the stars round to the nearest half.
- **Comments on the series page and on every chapter page.** Posting needs a logged-in account; reading is public.
- **The course rubric still holds.** The series comment form keeps name, email, content and rating, and comments show publicly. Admin can list and delete all comments, chapter comments included. The mobile app can rate and comment.

## Non-goals

- Removing a rating once given (only changing it).
- Replies, likes, editing or reporting comments.
- Stars on chapter comments.

## Anti-goals

- **A user's stars counting more than once** in the average. That is the bug this fixes.
- **Breaking the rubric's comment form** (name, email, content, rating).

## Approaches

1. **A separate ratings table (chosen).** One row per (user, series) holds the user's stars. Comments gain an optional chapter. The average and the count come straight from the ratings table.
2. **Keep stars on comments.** The average would use only each user's newest comment. It changes less, but you can't rate without commenting, and every average query has to find each user's latest comment. Rejected.
3. **A separate table for chapter comments.** It would duplicate the comment code. Dropped.

The user picked option A for where the stars live: a "Đánh giá của bạn" widget, plus the star field in the series comment form, both updating the same rating. They picked approach 1 for storage.

## Design

### Data (`server/schema.sql`)

- **New table `ratings`:**
  - columns: `user_id`, `title_id`, `stars TINYINT NOT NULL CHECK (stars BETWEEN 1 AND 5)`, `updated_at` (timestamp, updated on change)
  - `PRIMARY KEY (user_id, title_id)`, with both foreign keys `ON DELETE CASCADE`
- **`comments` changes:**
  - gains `chapter_id INT NULL`, with a foreign key to chapters `ON DELETE CASCADE`. `NULL` means a series comment.
  - loses its `rating` column
  - `title_id` stays on every comment, chapter comments included, so admin and cascades work unchanged
- **Seed:** each sample comment's stars become that user's rating (newest wins when one user has several). The seed adds a couple of sample chapter comments.
- **Real database:** run `npm run seed` then `npm run import` again. The README already says to re-seed after a schema change.

### API

| Route | Who | What |
|---|---|---|
| `GET /api/titles`, `GET /api/titles/:id` | anyone | `avg_rating` (1 decimal, or `null`) and `rating_count` come from `ratings`. The detail also has `my_rating` (the logged-in user's stars, or `null`). |
| `PUT /api/titles/:id/rating` `{ stars }` | logged in | Inserts or updates the user's rating; stars must be an integer 1–5. Returns `{ avg_rating, rating_count, my_rating }`. Unknown title → 404. |
| `GET /api/titles/:id/comments` | anyone | Series comments only (`chapter_id IS NULL`), newest first. Each one carries the writer's current rating for that series (`rating`, or `null`). Email stays hidden. |
| `POST /api/titles/:id/comments` `{ name, email, content, rating }` | logged in | Same validation as today. Saves the comment and inserts or updates the user's rating, in one transaction. |
| `GET /api/chapters/:id/comments` | anyone | The chapter's comments, newest first, without ratings. |
| `POST /api/chapters/:id/comments` `{ name, email, content }` | logged in | Same name, email and content rules. Unknown chapter → 404. |
| `GET /api/admin/comments` | admin | Adds `chapter_id`, `chapter_number` and `chapter_language` (null for series comments). It no longer returns `rating`. |

Not logged in → 401, as today.

### Website

- **Series page header:** the star average, "N đánh giá", and the views.
- **"Đánh giá của bạn" widget:** five clickable stars, and a click saves at once. A guest sees "Đăng nhập để đánh giá" linking to login.
- **Series comment form:**
  - name and email are prefilled from the account; content as today
  - the stars start at the user's current rating, or 5 if they have none
  - posting refreshes the header average and the widget
- **Reader:** a "Bình luận chương" section below the bottom chapter nav, for books and comics. It has a form (name, email, content) and the chapter's comments. A guest sees the login link.
- **`StarRating` display** rounds the stars to the nearest half and shows the number with 1 decimal. A half star is drawn in CSS with no images or libraries: a gradient or overlay on the ★ character.
- **Admin comment list:** a "Chương" column ("Chương 5 (EN)", or "—" for a series comment). The rating column goes. Delete works as today.
- **Cards and sorting** keep using `avg_rating`, which now comes from ratings.

### Mobile app

- **`TitleScreen`:** a "Đánh giá của bạn" star row that saves on tap. The header shows the server's `avg_rating` and `rating_count`, not an average of the loaded comments. The comment form keeps its stars, which update the rating.
- **`ChapterScreen`:** a comment list and a form below the chapter (name, email, content). Logged-out users see the login prompt the series form uses today.

## Constraints

- No new dependencies (−10 penalty for ready-made libraries).
- Exactly 3 layouts, split at 800px and 1200px: no new media queries.
- Simple code (ponytail).
- LF line endings.

## Left to the builder

- Exact CSS for the half star.
- Where the widget sits in the header at each layout.
- How the reader's comment section is styled.
- Test names.

## Calls I made (check these)

- **",5":** I read it as half stars in the average, so 4.3 shows four and a half stars and "4.3".
- **Comment stars show the writer's current rating.** Change your rating and your old series comments show the new stars, so one person never shows two different scores.
- **The widget saves on click,** with no "Lưu" button.
- **A rating can't be removed,** only changed.
- **Chapter comments have no stars.**
