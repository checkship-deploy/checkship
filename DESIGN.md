# checkship Design System & UI Architecture

**Document:** `DESIGN.md`
**Product type:** Open source, self-hosted deployment platform for compose files
**Frontend:** Next.js, React, TypeScript, Tailwind CSS, exported as static files into the Go binary
**UI primitives:** Radix UI
**Data tables:** TanStack Table, when a table needs more than sorting and filtering
**Icons:** Phosphor Icons. Logo and drawings are original
**Animations:** CSS on inline SVG for loaders and empty states
**Design philosophy:** Flat, cardless, content-first, line-framed SaaS interface.

**Design Read:** a signed-in tool for people who run their own servers, in a flat, cardless, line-framed style.
**Dials:** ENERGY 1 (people watch deployments here for hours) / RHYTHM 2 (sign-in, empty, and list screens differ in shape) / MOTION 2 (movement only where it explains something).

**Where this applies.** checkship shares this system with Watchtower, its sibling. The dashboard is `cmd/serve/web` (Next.js). File paths below are inside `cmd/serve/web`.

- The design before it, for the Svelte dashboard: `git show 8304691:DESIGN.md`.
- Sections 8 to 10 and the pages in section 22 still describe Watchtower's own pages. Use them as patterns. Each one is replaced when the checkship page like it moves.

---

# 1. Design Philosophy

## 1.1 Overall Design Direction

checkship must have a modern, professional, minimal, and content-first interface. The entire application should feel like one continuous workspace rather than a collection of separate cards, floating panels, decorative containers, and disconnected sections.

The visual language should follow a flat design philosophy with a shallow visual hierarchy, minimal component nesting, consistent spacing, carefully selected typography, solid background colors, and subtle separators.

The application must prioritize the actual work users perform: creating applications, deploying them, following their logs, and keeping targets, registries and backups in order.

The interface must never compete with the logs, files or information being presented.

Every visual element should have a functional purpose. Avoid decorative components that do not communicate useful information, improve navigation, or support an interaction.

## 1.2 Flat, Cardless, Content-First Design

The application must follow a flat, cardless page layout.

This is one of the most important design requirements.

A cardless interface does not mean removing all structural wrappers from the React component tree. It means avoiding unnecessary visual containers around individual components.

For example, a dashboard should not be constructed using:

- A card containing every statistic.
- Another card containing the recent repositories.
- Another card containing pull requests.
- Another card containing activity.
- Additional cards around individual list items.
- Nested cards inside those cards.

Instead, use a continuous page surface where the sections are organized through headings, spacing, typography, alignment, and subtle horizontal separators.

The preferred visual hierarchy is:

`Application Shell → Page → Section → Component`

Avoid unnecessary visual nesting such as:

`Application Shell → Page Container → Card → Inner Card → Content Wrapper → Component`

Use semantic HTML and React components freely. The restriction applies to unnecessary visual decoration, not the internal implementation structure.

### Core visual principles

1. One continuous application background.
2. One primary page surface.
3. No unnecessary card backgrounds.
4. No floating content containers.
5. No excessive borders.
6. No unnecessary rounded rectangles.
7. No decorative shadows.
8. No gradient backgrounds.
9. No glassmorphism.
10. No glowing accents.
11. No decorative blur.
12. No excessive visual nesting.

The application should feel like a clean professional desktop workspace.

## 1.3 Visual Hierarchy

Visual hierarchy must be established through:

- Typography.
- Font weight.
- Font size.
- Spacing.
- Alignment.
- Background contrast.
- Subtle separators.
- Consistent positioning.
- Functional color indicators.

Do not use shadows, glowing outlines, large rounded cards, or decorative background effects to establish hierarchy.

A section title should be recognizable because of its typography and positioning, not because it sits inside a large decorative container.

A pull request should be distinguishable through its title, metadata, status, and row spacing rather than an individual card.

A finding should be distinguishable through severity, description, file reference, and status rather than a colorful panel.

## 1.4 Design Principles

The entire application must follow these principles:

| Principle      | Description                                             |
| -------------- | ------------------------------------------------------- |
| Flatness       | Solid colors and no decorative depth                    |
| Simplicity     | Only necessary visual elements                          |
| Consistency    | Shared design rules across all pages                    |
| Clarity        | Important information is immediately recognizable       |
| Density        | Display useful information without excessive whitespace |
| Readability    | Typography and contrast remain comfortable              |
| Accessibility  | Keyboard navigation and visible focus states            |
| Functionality  | Every component must have a meaningful purpose          |
| Predictability | Interactions should behave consistently                 |
| Responsiveness | Layouts adapt to different screen sizes                 |

---

# 2. Absolute Visual Restrictions

These restrictions apply globally to every page, component, dropdown, sidebar, table, editor, and interaction.

## 2.1 No Gradients

Never use gradients anywhere in the application.

Do not use:

- Linear gradients.
- Radial gradients.
- Conic gradients.
- Gradient text.
- Gradient buttons.
- Gradient backgrounds.
- Gradient borders.
- Gradient overlays.
- Gradient illustrations.

All backgrounds must use solid colors.

## 2.2 No Glows

Never use glowing visual effects.

Do not use:

- Glowing buttons.
- Glowing borders.
- Neon outlines.
- Colored shadows.
- Glowing active navigation indicators.
- Glowing status indicators.
- Glowing icons.
- Glowing text.
- Ambient light effects.

Use normal color contrast and solid backgrounds to communicate active states.

## 2.3 No Glassmorphism

Do not use glassmorphism or translucent decorative surfaces.

Avoid:

- Frosted glass.
- Backdrop blur.
- Transparent floating panels.
- Glass navigation bars.
- Blurred backgrounds behind menus.
- Decorative transparency layers.
- Acrylic-style surfaces.

Menus must have solid, opaque backgrounds.

## 2.4 No Decorative Shadows

The interface must not depend on shadows for depth.

Avoid:

- Box shadows.
- Drop shadows.
- Sidebar shadows.
- Glowing shadows.
- Layered elevation effects.

Use solid background separation, spacing, and thin borders where necessary.

## 2.5 No Excessive Rounded Containers

Do not put every component inside a rounded rectangle.

Rounded corners should be reserved for controls that benefit from them, such as:

- Buttons.
- Inputs.
- Select controls.
- Dropdown menus.
- Small popovers.
- Avatars.
- Status badges.

The primary application layout should remain visually flat.

The radius is **6px everywhere it is used**: buttons, inputs, menus, popovers, avatars, focus rings. No other value exists in the Tailwind theme, and a lint rule rejects `rounded-*` classes other than `rounded-md`.

## 2.6 No Modals

Never use dialogs, alert dialogs, or overlay drawers. A confirmation expands inline, in the row or section it affects. A longer form is a page or an inline section.

---

# 3. Color System

The color system must use a carefully controlled collection of neutral colors.

checkship should support both dark and light themes.

The dark theme should be the primary design reference, while the light theme must receive equal attention and must not simply be an inverted version of dark mode.

Use solid background colors and neutral surfaces.

Every value is measured against `background`. Values live in `src/app/globals.css`, once per token.

## 3.1 Interface Tokens

| Token        | Dark                | Light               | Purpose                                                  |
| ------------ | ------------------- | ------------------- | -------------------------------------------------------- |
| `background` | `#0a0a0a`           | `#ffffff`           | Page, header                                             |
| `sidebar`    | `#0f0f0f`           | `#fafafa`           | Sidebar only, a very subtle distinction                  |
| `subtle`     | `#171717`           | `#f5f5f5`           | Hover, selected row, active navigation, menu surface     |
| `selected`   | `#333333`           | `#dcdcdc`           | The chosen option, hover on filled controls              |
| `foreground` | `#ededed` (16.9:1)  | `#171717` (17.9:1)  | Main text, main button fill                              |
| `muted`      | `#a1a1a1` (7.7:1)   | `#5c5c5c` (6.7:1)   | Descriptions, metadata                                   |
| `line`       | `#262626`           | `#e5e5e5`           | Guide lines and row separators, decorative               |
| `control`    | `#717171` (4.1:1)   | `#858585` (3.7:1)   | Border of a focused input, focus outlines, + marks. Not text |
| `chart-primary` | same as `brand`  | same as `brand`     | The data a chart is about. Only inside charts and share bars |
| `chart-compare` | same as `control` | same as `control`  | What it is compared with, and earlier days in a trend        |

Prefer `1px` separators. Do not surround every section with a border. Do not add another background for an individual section.

High contrast replaces these and the semantic colors with stronger values. See Settings in section 22.

## 3.2 Brand Tokens

| Token   | Dark              | Light             | Purpose                                             |
| ------- | ----------------- | ----------------- | --------------------------------------------------- |
| `brand` | `#5b9bff` (7.1:1) | `#2563eb` (5.2:1) | Lines and marks in drawings, and the data in charts |
| `pad`   | `#10203d`         | `#e4edff`         | Inside the outline of something that is missing     |

**One blue** is the brand color. It is the container that is moving: in the logo, in the drawings, and in what a chart counts. It is never a button, a link, a selection or a state.

The logo and the drawings have three tones of it, for light from above: `lantern-top`, `lantern-left` and `lantern-right`. The top is too pale to stand alone on white (2.6:1), so it always sits on a darker side.

Other drawing colors (`tower-*` for the crane, `slab-*` for containers, `barrier-*`, `failed-*`, `ground`) are defined next to these and used only inside SVG.

## 3.3 Semantic Colors

Semantic colors should communicate actual application states.

Do not use them as decorative accents.

| State       | Dark      | Light     | Usage                           |
| ----------- | --------- | --------- | ------------------------------- |
| `success`   | `#4ade80` | `#15803d` | Approved, completed, successful |
| `warning`   | `#fbbf24` | `#a16207` | Pending, caution, attention     |
| `danger`    | `#f87171` | `#b91c1c` | Failed, critical, rejected      |
| `info`      | `#60a5fa` | `#1d4ed8` | In review, informational        |
| `muted`     | `#a1a1a1` | `#5c5c5c` | Unknown, inactive, unspecified  |

Each theme has its own values so status text passes 4.5:1 in both.

Use semantic colors carefully.

For example, an approved review can display a green status label, but the entire row should not become green.

A critical finding can display a red severity label, but the entire findings section should not become a red card.

### Status presentation

Use compact labels with small amounts of background contrast when necessary.

Examples:

- Open: neutral.
- In review: blue.
- Approved: green.
- Changes requested: orange.
- Merged: neutral or green.
- Closed: neutral.
- Failed: red.

Semantic colors must be consistent across the entire application.

### Status icons

A state is a 16px icon with text, never a plain dot. The shape names the state, so it reads without the color. Only the icon has the semantic color. The text stays `foreground`.

| State                                   | Icon           | Color     |
| --------------------------------------- | -------------- | --------- |
| Connected, this device, done            | CircleCheck    | `success` |
| Connected, but nothing is shared        | CircleMinus    | `muted`   |
| Waiting for approval                    | Clock          | `muted`   |
| GitHub's limit is reached               | Clock          | `warning` |
| Needs SSO sign-in                       | KeyRound       | `warning` |
| Suspended at GitHub                     | CirclePause    | `warning` |
| Not refreshed                           | RefreshCwOff   | `warning` |
| Access removed                          | Lock           | `warning` |
| GitHub needs reconnecting               | Unplug         | `warning` |
| Disconnected by the person              | Unplug         | `muted`   |
| GitHub doesn't respond                  | CloudOff       | `warning` |
| Other notices                           | Info, TriangleAlert, CircleX | `muted`, `warning`, `danger` |

Reviews and syncs:

| State                                   | Icon           | Color     |
| --------------------------------------- | -------------- | --------- |
| Open pull requests                      | GitPullRequest | `muted`   |
| Needs review                            | Eye            | `warning` |
| Changes requested                       | FileDiff       | `danger`  |
| Approved                                | CircleCheck    | `success` |
| Draft                                   | CircleDashed   | `muted`   |
| Review requested, not given yet         | Clock          | `muted`   |
| Synced                                  | CircleCheck    | `success` |
| Sync failed                             | CircleX        | `danger`  |
| Permission needed                       | KeyRound       | `warning` |

The names above are Watchtower's, from Lucide. In Phosphor: `CheckCircle` for done, `Warning` for attention, `XCircle` for failed. `Notice` in `src/components/ui/notice.tsx` draws the message of a problem. While something loads, the Dot Matrix loader takes the icon's place.

## 3.4 Accent Color

The default accent should be neutral.

The primary button is inverted: `foreground` fill with `background` text. At most one per screen.

The product should not depend on a strong blue accent throughout the interface.

Semantic colors remain available for their intended status purposes.

The accent must not create neon, glow, or gradient effects.

## 3.5 Color Usage Rules

- Use the main background for the page.
- Use the sidebar background for navigation.
- Use `subtle` for meaningful interactive states.
- Use borders only when separation is necessary.
- Use primary text for important information.
- Use muted text for supporting information and metadata.
- Use semantic colors for status communication.
- Never use color as the only indicator of meaning.
- Always preserve sufficient text contrast.

---

# 4. Typography System

Typography is one of the main tools for creating hierarchy in this cardless interface.

Use a consistent sans-serif typeface.

Font: Geist for the interface. Geist Mono only for code, branch names, and commit SHAs, because those need aligned characters.

## 4.1 Font Scale

| Token         | Size | Weight | Usage                     |
| ------------- | ---- | ------ | ------------------------- |
| `--font-xs`   | 12px | 400    | Metadata                  |
| `--font-sm`   | 13px | 400    | Secondary content         |
| `--font-base` | 14px | 400    | Default interface         |
| `--font-md`   | 15px | 400    | Important body text       |
| `--font-lg`   | 16px | 500    | Section headings          |
| `--font-xl`   | 20px | 600    | Page headings             |
| `--font-2xl`  | 24px | 600    | Main page titles          |
| `--font-3xl`  | 28px | 600    | Occasional large headings |

The default application font size should be approximately 14px.

The application should be information-dense without becoming difficult to read.

## 4.2 Font Weights

Use the following weights:

- 400: Regular body text.
- 500: Medium labels and controls.
- 600: Important headings.

Do not make every heading bold.

Do not use excessively heavy typography.

## 4.3 Line Height

| Content          | Line height |
| ---------------- | ----------- |
| Interface labels | 1.4         |
| Body text        | 1.5         |
| Descriptions     | 1.5         |
| Page headings    | 1.2         |
| Code             | 1.5         |

## 4.4 Typography Hierarchy

Every page should have:

1. Page title.
2. Optional description.
3. Section heading.
4. Main content.
5. Secondary metadata.

Avoid unnecessarily large marketing-style headings inside the application dashboard.

The interface is a working environment, not a landing page.

---

# 5. Spacing System

Use a consistent spacing scale.

The application should feel organized through spacing rather than decorative containers.

| Token      | Size | Usage                 |
| ---------- | ---- | --------------------- |
| `space-1`  | 4px  | Small icon gaps       |
| `space-2`  | 8px  | Control spacing       |
| `space-3`  | 12px | Compact content       |
| `space-4`  | 16px | Standard spacing      |
| `space-5`  | 20px | Content grouping      |
| `space-6`  | 24px | Section spacing       |
| `space-8`  | 32px | Major separation      |
| `space-10` | 40px | Large section gaps    |
| `space-12` | 48px | Page-level separation |

Avoid arbitrary spacing values whenever an existing token works.

## 5.1 Content Density

The application should prioritize information density.

Tables, pull request lists, and repository listings should display useful information without excessive row heights.

However, information density should not mean compressing everything.

Use comfortable spacing around headings, sections, and primary actions.

---

# 6. Application Shell

The application shell consists of:

- Root application background.
- Attached sidebar.
- Workspace header.
- Main content region.
- Optional contextual workspace panels.

The shell must remain consistent throughout the authenticated application.

## 6.1 Overall Layout

Use a full-height application layout: `min-height: 100dvh`, with the sidebar attached to the left edge, the header at the top of the main area, and content filling the rest.

Do not use `100vh`. Phone browser bars cover part of it.

Do not use a centered floating dashboard container, and do not surround the workspace with a large rounded rectangle.

```
Application
├── Sidebar
└── Workspace
    ├── Header
    └── Main Content
        ├── Page Header
        └── Page Sections
```

## 6.2 Sidebar

Fixed to the left side of the shell. Expanded width 248px, collapsed width 64px. The choice is remembered in the browser.

### Top section

- checkship logo and product name.

### Navigation

In this order: Overview, Applications, Targets, Registries, Backups, Jobs, Settings. Only pages that exist are listed. Targets shows a red warning icon while one of them failed.

### Bottom section

- Documentation.
- Account button with the email, which opens the account menu.

**Account menu.** As wide as the button that opens it. In this order: email, Settings, API key, the theme, the language, and Sign out.

- The theme is one row: the word "Theme" on the left, and three icon buttons on the right for System, Dark, and Light. The chosen one has a `selected` fill. It applies at once and the menu stays open.
- The language is a row like it: EN and FR.
- Each icon has an accessible name and shows it on hover.
- Up and down go through every choice, as in the rest of the menu.
- When signing out fails, the menu stays open and says so.

Icons are Phosphor, 20px: duotone at rest, fill for the page you are on. Overview is `SquaresFour`, Applications `ShippingContainer`, Targets `HardDrives`, Registries `Stack`, Backups `Archive`, Jobs `ListChecks`, Settings `GearSix`. The bottom section has Documentation (`BookOpen`).

### Active navigation state

- `subtle` background.
- `foreground` text.
- `aria-current="page"`.

Do not use glowing indicators, gradients, or shadows.

### Hover state

`subtle` background, 120ms.

### Collapsed sidebar

- Hide text labels, keep icons, and show tooltips.
- Preserve active states.
- Keep the logo and the account menu.

### Phones

Below 768px the sidebar is replaced by a menu button in the header. It opens the navigation inline, pushing the page down. It is not an overlay.

## 6.3 Workspace Header

Compact and functional, 56px high. It contains:

- Sidebar toggle. On phones, the button that opens the navigation.
- Current page name.
- Account menu on phones, where the sidebar is hidden.

Search sits in the page header of the list it searches. Notifications are added when the product sends them.

A thin line runs under the header. No blur or transparency.

## 6.4 Main Content

The main content should use the available viewport width.

Recommended desktop padding:

- Horizontal: 28px to 32px.
- Vertical: 24px to 28px.

Use consistent content alignment across pages.

Do not force every page into the same narrow maximum width.

Repository pages, analytics pages, and code review pages should use the available horizontal space.

Use a narrower reading width only for content that benefits from it.

---

# 6A. Sightlines

The identity of the interface. 1px lines run edge to edge and cross at the edges of the layout, with a small + on each crossing. A frame is simply where lines meet. Nothing is filled.

| Where                            | Lines                                                                                          |
| -------------------------------- | ---------------------------------------------------------------------------------------------- |
| Sign-in                          | 448px column. Two vertical lines, top to bottom. Two horizontal lines, edge to edge. 4 + marks. A message pushes the form down and never moves the title |
| Signed-in shell                  | One vertical line on the sidebar edge, full height. One horizontal line under the header. + where they cross |
| Page sections                    | One line from the sidebar edge to the window edge, with a + on the sidebar edge                |
| Loading, empty, error, not found | The sign-in frame, centered in the main area                                                   |
| List beside details              | A second vertical line at the list's right edge, under the header. Section lines run from it to the window edge. + on both edges |
| Tables                           | Every row line runs from the sidebar edge to the window edge. A + only at the last line        |
| Lists inside a section           | Row lines inside the content only. No +                                                        |
| Menus, tooltips                  | No guide lines. 1px `line` border                                                              |
| Phones                           | Vertical lines sit in the 16px gutters. Horizontal lines stay full width                       |

Limits:

- One frame per screen, never nested.
- A + only where two guide lines really cross.
- Lines are 1px borders and the + is two 1px bars, in solid tokens, hidden from assistive technology.

Built with `GridFrame`, `Section`, and `Cross` in `src/components/layout`.

---

# 7. Page Layout Architecture

Every page should follow a predictable structure.

## 7.1 Page Header

A page header should contain:

- Page title.
- Optional description.
- Primary action.
- Optional secondary actions.

Example:

```
Pull Requests

Review and manage changes across your repositories.

[Filters] [Refresh] [Create action]
```

The title should be visually dominant.

The description should use secondary text.

Actions should remain compact.

Do not put the entire page header inside a card.

## 7.2 Section Structure

Use section headings and separators.

Example:

```
Overview

[Page description]

─────────────────────────────────────

Repository statistics

[Horizontal statistics]

─────────────────────────────────────

Recent pull requests

[Pull request table]

─────────────────────────────────────

Recent activity

[Activity list]
```

This structure is preferred over wrapping every section in a card.

## 7.3 Horizontal Statistics

Statistics should be displayed as a horizontal strip.

Example:

```
Repositories       Open PRs       Pending Reviews       Findings
12                 8              4                     6
```

Use:

- Large but restrained numbers.
- Small descriptive labels.
- Vertical separators where useful.
- Consistent widths.
- Tabular numerals.

Do not create a four-card statistics grid.

`SummaryStrip` in `src/components/repositories` is this strip. Each number has:

- its status icon and label
- one bar per day beside it. Earlier days are `chart-compare`, today has the color of the status. The bars are decoration for screen readers, because the text below says the change
- the change in 7 days and the share of all open ones

Lines separate the numbers. Below 768px they form two columns. Choosing one filters the table below it. A number that isn't complete has a **+**, and then no change is shown.

## 7.4 Empty States

One idea runs through all of them: a harbor crane stands ready on a 3D version of the line grid, and what is missing stands on the ground in a blue outline. Containers are solid blocks. Free places are dashed outlines.

| Situation               | Scene      | Drawing                                               | Action                  |
| ----------------------- | ---------- | ----------------------------------------------------- | ----------------------- |
| No applications         | `first`    | The first container comes down on its place            | New application         |
| No deployments          | `deploy`   | A container goes from the yard onto the server         | New deployment          |
| No targets              | `server`   | A container on the hook, and only an outline of a server | New target            |
| No registries           | `store`    | An outline of a store of images                       | New registry            |
| No backups              | `copy`     | The container is there, its copy is an outline with a + | Upload a backup        |
| No volumes to back up   | `disk`     | An outline of a disk                                  | None                    |
| Logs can't be read      | `blocked`  | A yellow barrier before the containers                | Try again               |
| Page not found          | `notFound` | An empty hook over an empty place                     | Go to the overview      |
| Loading failed, crash   | `failed`   | The crane is off, and one container is red            | Try again, Reload       |

- Title, one sentence with the cause, at most one action. Left-aligned, inside the line frame, never in a card.
- The drawing shows the real situation. It is hidden from screen readers because the text says the same.
- A search or filter with no matches is one line of text with a "Clear filters" action, no drawing.
- New pages build their drawing from the same parts in `src/components/states/scenes.tsx`.

---

# 8. Repository Management Design

The repository page should be a clean, information-rich listing.

## 8.1 Repository Page

From top to bottom:

- Page title, repository count, and when the workspace was last synced. Refresh and Import repositories at the right.
- One line for each problem, only when there is one. It names the cause and the way out.
- The strip with open pull requests, needs review, changes requested, and approved (section 7.3).
- Search, visibility, language, and review status. "Include archived" only when something is archived.
- The table.

Filters, order, and page are in the address. Going back from a repository brings the same list back.

## 8.2 Repository Table

| Column         | Information                                                                | Shown                     |
| -------------- | -------------------------------------------------------------------------- | ------------------------- |
| Repository     | Owner and name, and a problem beside it, such as "Access removed"          | Always                    |
| Description    | One line of plain text                                                     | On the widest screens     |
| Default branch | Mono                                                                       | Where there is room       |
| Language       | Main language                                                              | Always                    |
| Visibility     | Public, private, or internal, and whether it is archived                   | Where there is room, and on phones |
| Open PRs       | Right-aligned number                                                       | Always                    |
| Review         | Icon and count for needs review, changes requested, and approved           | Always                    |
| Last synced    | Relative or exact, as chosen in Settings. A failed sync has an icon        | Always                    |
| Actions        | Open details, Refresh, Open at GitHub, Remove from workspace               | Always                    |

- The three review counts keep their place in every row, so a column can be scanned. A zero is left empty.
- The name opens the details page. Only the menu leads to GitHub.
- "Last synced" is the last complete read. A failure never changes it.

Use `DataTable` (section 13.3). Removing asks inside the table, in place of the row.

Avoid rounded containers around individual rows.

## 8.3 Repository Details

The details are the page. Charts are a small part of it: two in the overview, and one for the cost of AI reviews.

| Part              | Content                                                                                              |
| ----------------- | ---------------------------------------------------------------------------------------------------- |
| Header            | Owner's picture, owner and name, the full description, sync status. Refresh, Open at GitHub, menu     |
| Strip             | The same four numbers for this repository. Choosing one opens the Pull requests tab with that filter |
| Overview, wide    | Pull requests, People, and Activity at the left. At the right About, Languages, Contributors, Clone, Sync and access |
| Overview, narrow  | One column, in the same order as the work: pull requests first                                       |
| Pull requests tab | All open ones, with search, review status, and person                                                |
| AI review tab     | Activity: what the checks found, whether it was useful, and the cost. Settings: when, where, what, notes, limits |

- Tabs are Radix Tabs on the guide line. The chosen one has a 2px `foreground` line. The tab is in the address.
- Parts are separated by guide lines with a + where they cross. No cards.
- Every fact is a label and a value. A fact that doesn't exist is left out, and "No license" is said.
- "Synced" is about Watchtower and "Updated" is about GitHub. They are never merged.
- Without access, only the copy from the import is shown, and one notice says why.

---

# 9. Pull Request Management Design

Pull requests are one of the main objects in Watchtower.

The pull request page should prioritize fast scanning.

## 9.1 Pull Request Listing

Display:

- PR number.
- PR title.
- Repository.
- Author.
- Status.
- Review state.
- Changed files.
- Updated date.

Provide filters for:

- Open.
- Closed.
- Merged.
- Awaiting review.
- Approved.
- Changes requested.

Use compact filters above the table.

Do not create a card for every pull request.

## 9.2 Pull Request Detail Header

The header should display:

- Pull request title.
- PR number.
- Author avatar.
- Source branch.
- Target branch.
- Status.
- Merge state.

Provide primary actions where appropriate.

The header should remain compact and readable.

## 9.3 Pull Request Tabs

Recommended tabs:

- Conversation.
- Commits.
- Files Changed.
- Reviews.

In Watchtower these are places in one page: the discussion and the reviews at the right, the files at the left. **Commits** opens from the number in the header and takes the place of the code:

- Grouped by day, oldest first, each with picture, author, message, commit ID, and time. The full message opens in place.
- One commit shows its message and only its own changes, with previous and next. It is for reading, and says that comments belong to the whole pull request.
- A person without a GitHub account keeps their own name. A missing name is never replaced with "GitHub".

The active tab should use a subtle neutral indicator.

Avoid decorative pill containers around the entire tab system.

---

# 10. Code Review Workspace

The code review workspace is the most important and visually complex part of Watchtower.

It must prioritize code readability and efficient navigation.

The design should be inspired by professional developer tools, not generic administration dashboards.

## 10.1 Workspace Layout

Use a three-region layout:

```
┌───────────────────────────────────────────────────────┐
│ Pull Request Header                                   │
├────────────┬──────────────────────────┬───────────────┤
│ File       │ Code Diff                │ Review        │
│ Explorer   │                          │ Context       │
│            │ Added and removed lines  │ Findings      │
│ Changed    │ Inline comments          │ Comments      │
│ Files      │ Syntax highlighting      │ Review state  │
└────────────┴──────────────────────────┴───────────────┘
```

### Left region: File Explorer

Recommended width: 240px.

Responsibilities:

- List changed files.
- Display folders.
- Display file names.
- Display file change status.
- Show added and deleted line counts.
- Search files.
- Expand and collapse folders.

Use Radix Collapsible where appropriate.

The file explorer should use a solid background.

A thin vertical separator can distinguish it from the code region.

### Center region: Code Diff Viewer

This should receive the largest amount of horizontal space.

Recommended behavior:

- Display changed files.
- Syntax highlighting.
- Added lines.
- Removed lines.
- Context lines.
- Line numbers.
- Inline comments.
- Expandable unchanged sections.
- File-level navigation.

Use a monospace font.

Font: Geist Mono.

Avoid excessively colorful syntax highlighting.

Keep the code background neutral.

Added and removed lines should use subtle semantic backgrounds that preserve text readability.

Do not make the entire editor background green or red.

### Right region: Review Context

Recommended width: 300px to 340px.

Display:

- Review summary.
- AI findings.
- Human comments.
- Review decisions.
- Finding severity.
- Comment threads.

The panel should remain a functional part of the workspace rather than a decorative floating card.

Use subtle dividers between its sections.

## 10.2 Diff Presentation

Code differences must be immediately understandable.

Use:

- Monospace typography.
- Consistent line height.
- Fixed-width line number columns.
- Minimal syntax colors.
- Subtle green added-line backgrounds.
- Subtle red removed-line backgrounds.
- Clear inline comment indicators.

Avoid unnecessary animation when navigating between changed files.

The diff viewer should support long files without causing the entire application to scroll horizontally.

## 10.3 Inline Comments

When a user selects a line or line range, provide a comment action.

The comment composer should appear near the selected code.

It should include:

- Comment text area.
- Submit action.
- Cancel action.
- Optional thread replies.

The composer should use a solid background and a functional border.

Do not wrap every comment in a decorative card.

## 10.4 Review Findings

Findings should appear in a structured list.

Each finding should include:

- Severity.
- Title.
- Description.
- File reference.
- Line reference.
- Status.
- Created by.
- Optional resolution.

Severity colors must be consistent.

The finding itself should remain visually simple.

Findings by AI follow these rules:

| Part            | Rule                                                                                                             |
| --------------- | ---------------------------------------------------------------------------------------------------------------- |
| Status          | At the top of the panel, always in one form: icon, one line, details, at most two buttons                          |
| Order           | New, still there, no longer found. Inside a group the worst come first                                           |
| Explanation     | "What it changes" in the summary and on top of the report. It always says who wrote it, or that it is about older code |
| One finding     | Severity, certainty, and place in one line, then where it stands at GitHub. Open: why, happens when, proof, suggested change, replies, actions |
| At GitHub       | Icon and words: "On GitHub", "Posting to GitHub", "Could not post", "Only in Watchtower". Replies are under their finding, and not a second time in the discussion |
| Proof           | Lines that can be chosen. A finding without a real line is never shown                                           |
| In the code     | One closed row under the line. It opens in place, with the actions                                               |
| Report          | Takes the place of the code, with Problems, Files, Cost, and History as tabs. It is not a dialog                  |
| At work         | Every step with its state, and a clock. Nothing may look stuck                                                   |
| Money           | Shown before a check, during the month, and after. An estimate is called one                                     |
| Certainty       | "No longer found", never "fixed". "No problems found" says that this is no proof                                 |
| Posting         | The app posts by itself, unless an owner chose "By hand". Always as Watchtower and marked as AI, never in a person's name, never as an approval |
| Who can read it | Said wherever someone can post or turn posting on                                                                |
| Actions         | "Add as my comment" fills in an editor, and is missing once a finding is at GitHub. Only people commit code       |

Findings use the severity icons with their word. The charts of the report use `chart-primary` and `chart-compare`, never the severity colors.

## 10.5 Review Submission

The review submission area should provide:

- Approve.
- Request changes.
- Comment only.

Confirm inline, next to the decision. No dialog.

The review decision must be clear before submission.

---

# 11. Forms and Inputs

All form elements should use consistent dimensions and styling.

## 11.1 Inputs

Input height: 44px.

Use:

- A solid `subtle` fill and no visible border.
- Clear labels.
- Consistent horizontal padding.

On focus, the input's own 1px border turns `control`. Nothing is drawn outside the input: no outline, ring, or glow.

## 11.2 Buttons

Provide three button styles:

### Primary

Used for important actions.

- Solid neutral background.
- High-contrast text.
- Medium font weight.
- Compact padding.

### Secondary

Used for supporting actions.

- Solid `subtle` fill, `selected` on hover.
- No visible border. Filter menus look the same.
- Normal text color.

### Destructive

Used for destructive actions.

- Red text on the same `subtle` fill, no red border.
- Clear confirmation where necessary.

Buttons must not use gradients or shadows.

### No bright borders

Never use a `foreground` border or outline to show that something is chosen or focused. In dark mode it becomes a white frame that pulls the eye away from the content.

| State                      | How it shows                                                              |
| -------------------------- | ------------------------------------------------------------------------- |
| Chosen                     | `selected` fill, heavier `foreground` text, and a check where there is room |
| Hover                      | The next fill: `subtle`, then `selected`                                  |
| Keyboard focus, buttons    | 2px `control` outline, 2px away. Does not show after a mouse click        |
| Focus, inputs              | The input's own border turns `control`                                    |

High contrast is the exception. People choose it to see edges, so controls get a `control` border there.

## 11.3 Button Dimensions

| Type                                | Height |
| ----------------------------------- | ------ |
| Default                             | 44px   |
| Compact, inside rows and the header | 36px   |

Compact controls still get a 44px touch area on touch screens. Radius is always 6px.

## 11.4 Loading Button

The button keeps its width and height. Its icon becomes the Dot Matrix loader, the label says what is happening ("Redirecting to GitHub..."), further clicks are ignored, and focus stays.

---

# 12. Radix UI Component Guidelines

Use Radix UI as the accessible interaction foundation.

The visual styling must remain consistent with the flat design system.

Recommended primitives:

| Radix primitive | Application usage            |
| --------------- | ---------------------------- |
| DropdownMenu    | Actions and account menus    |
| ContextMenu     | File and repository actions  |
| Select          | Filters and configuration    |
| Popover         | Compact contextual controls  |
| Tooltip         | Icon explanations            |
| Tabs            | Repository and PR navigation |
| ScrollArea      | File explorer                |
| Separator       | Section separation           |
| Checkbox        | Selection and settings       |
| Switch          | Preference controls          |
| RadioGroup      | Review decisions             |
| Collapsible     | File tree                    |
| Accordion       | Expandable details           |

Menus should have solid backgrounds and clear boundaries.

Dialog and AlertDialog are not used (see 2.6).

Focus states must be visible and accessible.

---

# 13. Tables and Lists

Tables are fundamental to checkship.

Use TanStack Table where advanced table functionality is required.

## 13.1 Table Appearance

Tables should use:

- Solid page background.
- Subtle horizontal row separators.
- Compact but readable rows.
- Consistent column spacing.
- Clear headers.
- Subtle hover backgrounds.
- Proper alignment.

Avoid:

- Card-based table rows.
- Heavy borders around every cell.
- Excessively large row heights.
- Decorative backgrounds.
- Unnecessary rounded table containers.

## 13.2 Row Interactions

Rows may support:

- Navigation.
- Selection.
- Context actions.
- Keyboard focus.
- Hover highlighting.

## 13.3 The Table

There is one table, `DataTable` in `src/components/ui/data-table.tsx`, built on TanStack Table.

| Part         | Rule                                                                                                     |
| ------------ | -------------------------------------------------------------------------------------------------------- |
| Lines        | 1px `line`, on the cells, across the full width of the page. Never a box around the table                |
| Gutter       | 32px inside the first and last cell, 16px on phones, so text lines up with the page title. `table-gutter` |
| Rows         | 40px, 32px in Compact (`--row-height`). Rows with two lines: 48px and 40px (`--tall-row-height`)         |
| Header       | 36px, 13px `muted`. Stays at the top while the page scrolls                                              |
| Columns      | The name takes the space that is left and is cut last. The owner is cut before the name                  |
| Order        | A header that sorts is a button with an arrow and sets `aria-sort`. Text starts with A, numbers and times with the highest |
| Numbers      | Right-aligned, tabular                                                                                   |
| Room         | A column has a width from which it is shown. "Centered" pages stay narrow, so they use `roomy` and not the window |
| Hover        | `subtle`                                                                                                 |
| Selected     | `subtle` and a filled box. With hover, `selected`                                                        |
| Narrow       | Below 768px of space the other cells wrap under the name, and a row is at least 60px                     |
| Touch        | Boxes and row buttons are 44px                                                                           |
| Loading      | Still bars in the real columns                                                                           |
| Paging       | 50 rows. Previous and Next show only when there is more than one page                                    |

Selection:

- The header box selects the rows of this page only and has three states.
- A selection survives searching, filtering, and paging. A row that can't be chosen has no box.
- A bar at the bottom of the window shows the count, Clear, and the primary action. The filters stay usable.
- After the action, focus moves to its result.

Interactive rows must provide a visible indication of their state.

## 13.3 Lists

Lists should use natural document flow.

Separate items through spacing or subtle dividers.

Do not automatically wrap each item in a card.

## 13.4 A List Beside What Was Chosen

Targets, registries and jobs. The list stays while one item is open, so there is no table and no way back to look for.

- The list is 304px, with its title and one compact button on top. Its rows are 64px: an icon, the name, one line about it. A state shows at the end of a row only when it needs attention or is moving.
- The first row is everything at once ("All targets", "The queue"). The chosen row has a `subtle` fill, a 2px `foreground` line on its left and heavier text.
- Arrow keys move between rows. `/` focuses the search where a list can grow long.
- Below 928px of room, one of both shows: the list with its overview below, or the chosen item. The breadcrumb leads back. The place of the scrollbar is always kept, so a longer page never switches between the two.
- An empty list is one empty state over the whole page (section 7.4), without the list.

**Details.** From top to bottom: name, state and actions with the drawing on the right; a strip of numbers (section 7.3); sections. The section that says what went wrong comes first.

**Drawings.** They are made from the data: one container for each environment on a target, one for each job in the queue. A key explains the colors, and the same facts stand in text.

**Ways.** Where something goes through several places, `Path` draws them in a row, or in a column where there is no room. One line runs through it with a dot for each place, and the failed icon where it is broken ("Timelines", below).

**Saved settings.** `SettingRow`: what is saved, and a compact button that opens its fields in the same place, with Save and Cancel. One is open at a time. Opening moves the focus to the first field; closing returns it to the button. Secrets say that they are saved and are never shown.

Built with `Panes` in `src/components/layout/panes.tsx` and the parts in `src/components/layout/detail.tsx`.

---

# 13A. Charts and People

A chart answers a question that a number can't. Prefer the number, and put it above the chart.

| Part          | Rule                                                                                                   |
| ------------- | ------------------------------------------------------------------------------------------------------ |
| Form          | Columns from zero, square ends, 2px apart. One axis                                                    |
| Color         | `chart-primary` for the subject, `chart-compare` for the comparison. Status colors stay with statuses  |
| Text          | Text tokens, never a series color. A legend from two series on                                        |
| Grid          | Few solid 1px `line` lines, horizontal                                                                 |
| Reading       | The whole column band shows the values. With the keyboard: Tab, arrow keys, Escape                     |
| Table         | Every chart has "Show as table" with the same numbers                                                  |
| Missing data  | A gap or one sentence. Never a zero                                                                    |
| Motion        | None                                                                                                   |

Built with `DailyChart` in `src/components/deployments`. Failed parts are outlined in `danger`, so color is not the only difference. Check a new color with a color-blindness tool on both backgrounds.

People are always shown with their picture, in `Avatar`: 6px corners, the first letter when there is no picture, and a deleted account as "?". The login stands beside it, or is the accessible name where only pictures fit. Bots are labelled "bot".

---

# 14. Confirmations, Dropdowns and Popovers

## 14.1 Inline Confirmation

A destructive action asks in place. The row expands to show what will happen, a confirming button that names the action, and Cancel. Focus moves to Cancel, and returns to the original button when it closes. Escape cancels.

What takes a lot of work to get back (a target, a registry) asks for its name first. Focus then goes to that field. When something still uses it, the row says what has to move first and has no confirming button.

## 14.2 Dropdown Menus

Menus should have:

- Solid background.
- Clear item spacing.
- Consistent icon alignment.
- Subtle hover state.
- Keyboard navigation.

## 14.3 Popovers

Use popovers for small contextual controls.

Do not use popovers to display entire application pages.

---

# 15. Theme System

The application must support:

- Light.
- Dark.
- System.

Dark is used until the person picks. System follows the computer and changes live. The choice is stored in the browser and applied by a small script in `<head>` before the first paint, so there is no flash.

Use CSS variables for design tokens.

All tokens live in `src/app/globals.css`, selected by `data-theme` on `<html>`.

Use one shared token system and change the token values according to the active theme.

Avoid maintaining separate component implementations for dark and light themes.

Every component must use the same semantic variables.

The theme must cover:

- Application shell.
- Sidebar.
- Header.
- Navigation.
- Tables.
- Forms.
- Dropdowns.
- Code viewer.
- Comments.
- Findings.
- Notifications.
- Empty states.

Code syntax themes may change according to the active theme, but the surrounding workspace must preserve the application's neutral visual language.

---

# 16. Animation and Transitions

Animations should be subtle and purposeful.

Animate only where it improves feedback or helps people understand a transition.

Recommended transition duration:

| Interaction         | Duration  |
| ------------------- | --------- |
| Hover               | 100–140ms |
| Button feedback     | 100–140ms |
| Sidebar collapse    | 180–220ms |
| Dropdown appearance | 120–160ms |
| Tab indicator       | 150–180ms |

Use simple opacity and position changes.

| Loader or drawing | Behavior                                                                  |
| ----------------- | ------------------------------------------------------------------------- |
| Page loader       | The crane carries a container across, again and again, 3.6s               |
| Section loader    | Light passes between the two sides of the logo's container, 1.4s          |
| Button loader     | Dot Matrix: 3 x 3 dots, a diagonal wave every 1.2s, in the button's color  |
| Empty state       | Plays once, 1.3s: the crane arrives, then the object rises                |

These are CSS on inline SVG, because loading screens arrive before JavaScript. Page and section loaders appear after 300ms, so quick loads never flash them. Button loaders appear at once, because they confirm the click. Every loader has text beside it.

Avoid:

- Large scale animations.
- Bouncing.
- Elastic movement.
- Excessive spring effects.
- Continuous decorative animation. Only loaders repeat, because they report ongoing work.
- Animated gradients.
- Glowing transitions.
- Unnecessary loading animations.

With reduced motion, from the computer or from Settings, drawings show their finished shape with no movement.

Animation must never interfere with code navigation or reading.

---

# 17. Iconography

Use Phosphor Icons consistently: `@phosphor-icons/react/ssr`, regular weight. Only the navigation uses duotone and fill.

Recommended icon sizes:

| Size | Usage                    |
| ---- | ------------------------ |
| 14px | Compact inline actions   |
| 16px | Standard interface icons |
| 20px | Navigation, lists by day |
| 24px | In front of a row        |
| 28px | Timelines                |

Avoid mixing different icon libraries.

Icons should communicate functionality.

Do not add decorative icons to every heading.

An icon stands on its own: no box, ring or fill around it. In front of a row it is 24px (`RowIcon` in `src/components/ui/row-icon.tsx`), in a timeline 28px. The numbers of steps have no box either. Buttons, form controls and cards to choose from keep their own shape.

---

# 17A. Logo

**The Loading bay.** A letter C in grey, and a blue container that slides out of it. Cut corners keep the C readable. Solid faces lit from above, no outline, no background shape. In the light theme the C turns dark so it stays visible. The name is set in Geist 600, lower case.

| Version                | File                                 | Use                                    |
| ---------------------- | ------------------------------------ | -------------------------------------- |
| Source                 | `assets/brand/logo-mark.svg`         | Every other file is made from it       |
| In the app             | `src/components/brand/logo.tsx`      | Sign-in 52px, sidebar 28px, section loader 24px |
| Tab icon               | `src/app/icon.svg`                   | Follows the theme of the system        |
| With its name          | `assets/brand/logo.svg`, `docs/public/logo-*.svg` | README, documentation    |
| Picture files          | `assets/brand/icon.{png,ico}`        | Where SVG doesn't work. Middle greys that show on white and on black |

After a change to the source, run `npm run build:icons` at the repository root. A test compares the logo in the app with the source.

Do not recolor, outline, rotate, or place it on a filled shape.

---

# 18. Responsive Design

Although checkship is primarily a desktop tool, the application must adapt to smaller screens.

## Desktop: 1200px and above

- Full sidebar.
- Full workspace header.
- Multi-column layouts.
- Three-region code review workspace.
- Full repository tables.

## Tablet: 768px to 1199px

- Collapsible sidebar.
- Reduced horizontal spacing.
- Simplified tables.
- Contextual panels may collapse.
- Review workspace may use tabs for secondary regions.

## Mobile: Below 768px

- Compact navigation.
- Navigation opens inline under the header.
- Tables use responsive columns or list representations.
- Code review workspace becomes a single-column layout.
- File explorer and review context become separately accessible views.

Do not attempt to squeeze a desktop three-panel code review interface into a mobile viewport.

Preserve the important functionality while changing the layout.

---

# 19. Accessibility

Accessibility is mandatory.

Follow these principles:

- Use semantic HTML.
- Support keyboard navigation.
- Provide visible focus indicators.
- Use accessible Radix primitives.
- Associate inputs with labels.
- Provide accessible names for icon-only buttons.
- Use appropriate ARIA attributes.
- Maintain sufficient text contrast.
- Do not communicate state through color alone.
- Support reduced motion.
- Preserve logical tab order.

Every interactive element must be usable without a mouse.

---

# 20. CSS Architecture

Use CSS variables for design tokens.

Keep styling centralized and predictable.

See `src/app/globals.css` for the values. Section 3 lists them.

Use semantic variables in components rather than hardcoding colors.

Avoid introducing random colors that are not defined in the design system.

---

# 21. Component Architecture

Organize UI components by responsibility.

```
src/components/
  brand/          logo, isometric, crane
  layout/         grid-frame, cross
  states/         empty-state, loaders, scenes
  ui/             button, button-styles, dot-matrix-loader, notice, text-field
```

Watchtower has the next parts already: its app shell, sidebar, header, sections, tables, menus and charts. Bring each one over with the first page that needs it.

Shared components must use the same design tokens.

Do not create slightly different versions of the same button, input, status indicator, or navigation item for individual pages.

---

# 22. Page-Specific Design Rules

## Dashboard

Use:

- Page heading.
- Horizontal statistics.
- Recent repositories.
- Recent pull requests.
- Activity feed.
- Attention-required section.

Avoid dashboard card grids.

## Repositories

See section 8.

## GitHub Integration

One page, from top to bottom: the connected account, the accounts and organizations, and the repositories of all of them together.

- Start with every account in one list. An account filter narrows it.
- Every organization shows its own status: connected, waiting for an owner's approval, needs SSO sign-in, suspended, or not refreshed. One problem never hides the others.
- An empty list says why, with at most one action.
- Imported repositories stay when GitHub is disconnected or access ends. The page says so before disconnecting.
- Results and problems are notices in the page. There are no toasts.

## Pull Requests

Use:

- Pull request table.
- Status filters.
- Author information.
- Review state.
- Change statistics.

Avoid oversized PR cards.

## Code Review

Use:

- Three-region workspace.
- File explorer.
- Code diff.
- Review context.
- Inline comments.
- Findings.
- Report of a check, in place of the code.
- Review submission.

Prioritize code visibility.

## Activity

Use a chronological list.

Group events by date when useful.

Avoid cards for individual events.

## Overview

The page answers three questions, in this order: what is running now, what needs me, and how it went. It keeps itself up to date, so it has no refresh button anywhere.

**Now.** One deployment in large: the one that runs, or else the last one that ended. It has its state, a clock beside its usual time, a bar that fills up to that time, and the last five lines of its log. A failed one says why in the place of two lines. Beside it stand three links: what comes next, the targets, and the job queue. Both blocks keep their height, so nothing below them moves while a deployment comes and goes.

**Needs attention.** Only what somebody can act on: a failed deployment in production, a target that failed, a job that keeps failing. Each is one row over the whole width that says what happened, with its button at the end. With nothing to do, it is one calm line.

**The period.** 7, 30 or 90 days and one environment, both in the address. They change the numbers, the chart, the reasons, the applications and the activity, and nothing above them. The filters stay at the top of the window as far as the applications, and say what the numbers are compared with, so each number only says "more than before".

**Day by day.** One block with two rows above the same days: how many deployments, and how long they took. Pointing at a day, touching it or the arrow keys mark it in both rows, and one line reads it out. A day with failures leads to the page that lists them. The same block is also a table.

**Bars are parts of a whole.** Why deployments failed and how each environment went are bars out of all of them, with "5 of 7" beside them. A full bar is always everything, never just the largest. Failed is hollow, here and everywhere else on the page.

**Applications and activity.** Each application shows its last 20 deployments: a bar is one deployment, as high as it took long, and a running one grows. From 66rem the days of the activity stand in a column of their own beside their deployments.

**How it stays honest.** Nothing says that the page is live: it just is. Only when the server doesn't answer does a line say so. A block that can't load keeps its last numbers and says how old they are, or counts down to its next try. Something that just changed is marked for a moment, without moving what somebody is reading. With reduced motion, nothing moves.

**First time.** With no application, the page is the three steps to the first deployment (section 7.4).

## Applications

**The list.** A table with one row for each application: its logo or first letter, the name with its address, then the latest deployment of production and of staging, its target, and its last 12 deployments. `/` searches, and a target narrows it. The other actions are in one menu at the end of the row. "New application" is a menu: your own, or from a template.

**One application.** A header with the name, the state of each environment, Visit and the Deploy menu, then tabs: Overview, Deployments, Compose file, Logs, Backups, Settings. A question about deploying again opens under the tabs, on the page where it was asked. An application that was never deployed shows one empty state (section 7.4), and one that is being deleted shows only that.

**Deployments.** The list stays beside the open one (section 13.4), grouped by day, filtered by environment. One deployment shows its state, how long it waited and ran, its steps and its log.

- What went wrong comes before the log: the reason in one sentence, what to check, and the error itself.
- The log follows its end while it grows, and stops as soon as somebody scrolls up. Long downloads are one line each.
- Redeploy, Promote and Cancel say what will happen before they do it. "Not now" and "Keep it" have the focus.

**Logs.** The page is the log: filters in one row above it, the containers in a strip, then the lines, as high as the window. New lines wait while it is paused, and their number is shown. Text of a program is never translated, colored by guess, or cut without saying so.

**Settings of an application.** `SettingRow`s (section 13.4). Variables and domains have pages of their own for each environment, with a bar at the bottom that saves. Nothing typed is lost without a question. Every domain shows its state, and what to do about it in one sentence.

**Backups.** What is on disk, then the backups. Making, uploading and restoring one are pages, the same ones as under Backups (section below).

**Templates.** A list with a search and kinds, then one page with only the fields the project needs. Passwords are made for you. What was chosen is found again on the Overview, under "Sign-in and connection".

**Timelines.** `Path` is one line with a dot for each step. In a row the icon stands above its dot and the text under it, all on one axis. In a column the dots are on the left. A filled `brand` dot and line were reached, a hollow dot on a `line` colored line is still to come. The loader takes the place of the dot while a step is being done, and the failed icon where it stopped. Never fill a dot for something that did not happen yet.

## Backups

The first page answers one question before all others: if I had to go back now, how much would I lose? The rest is about where the copies are, and what to do about it.

**How far back you can go.** One row for each environment that keeps data, the one that needs a backup most first. A row is a ruler of the last 30 days, with more room for the last ones. A dot is a backup: filled for the newest good one, hollow for the others, hollow and red when it failed. The bar from the filled dot to now is what would be lost. The state beside it says the same in words, so the ruler is never the only way to know. "Back up" asks in the row itself.

**Two places.** Everything about storage comes back to one rule: a copy in one place is a copy that can be lost. So a backup says "In two places", "Only on this server", or "Twice on this server" when the storage runs on the same machine. "If something is lost" says it in sentences: an application, this server, the storage.

**Now.** The backup that runs, beside its usual time, with its way as a `Path`. A restore is the same on the page of its backup.

**One backup.** Its way first, then what it holds, then the ones before and after it on the same ruler. A failed one says what to do before anything else.

**Restore, new, upload.** One form beside "What happens" or "Where it goes", which follows the choices. What replaces data asks in place, with the focus on Cancel. Without a safety backup, the name of the application has to be typed.

**After a failed restore** the page says which of three things is true: nothing was replaced, it was put back, or the application stays stopped. Never only "failed".

**Storage.** What is set, in `SettingRow`s. The editor opens in the row. A test shows its four steps and where it stops. Copies that still have to move from another storage have a block of their own until none is left.

The pages under one application are the same components beside the list of that application. There, Deploy is the primary button, so Restore is not.

## Settings

One long page: a header with the search, a bar that jumps to each section, then the sections. Each has its name and one sentence on the left, and its controls on the right. No card for every setting.

Order: Appearance, Language, Email, Password, Devices, API key, About. Each has an address, such as `/settings/#api-key`.

**Icons.** Each section, each appearance choice and each starting point has one: Phosphor duotone, 20px, `muted`, left of the name (18px in the section bar). They repeat the name, so they are hidden from screen readers. They are listed in `src/components/settings/icons.ts`.

**Section bar.** A tab row (section 7) that stays at the top while the page scrolls and marks the section on screen. It scrolls sideways on phones.

**What changed.** Under the title of Appearance: how many choices differ from the defaults, and "Reset appearance". No sample rows: the page itself shows every choice.

**Start from.** Two starting points, "Easier to read" and "More on screen". Each sets several choices at once, puts the others back to their defaults, and offers Undo.

**Theme cards.** The one place with cards, because each card is a picture of the choice.

- Three small cards in one row, at most 576px together: System, Dark, Light. Below 296px they become rows with the picture on the left.
- Each shows the workspace drawn small in that theme, from the real color tokens. System shows light on the left half and dark on the right.
- The name sits under the picture. All cards have the same `line` border. The chosen one has a `selected` footer, heavier text, and a check, so color is never the only signal.

**Setting rows.** Name and one sentence on the left, control on the right. The control moves under the text when space is short. Rows are separated by lines and grouped under Color, Text, Layout, and Behavior.

- Two to four options use `SegmentedControl`. All options stay visible on one `subtle` fill, and the chosen one has a `selected` fill and heavier text. Nothing moves when the choice changes.
- Theme cards and segments are radio buttons: arrow keys move between them, and the choice applies at once. There is no Save button.
- A row that differs from its default has a button that puts it back.
- "Reset appearance" shows only when something differs from the defaults. It acts at once and offers Undo.

**Appearance choices.** Each one is an attribute on `<html>`, listed in `src/lib/preferences.ts`. CSS reads the attribute, so components do not ask for it. The first value is the default.

| Choice          | Options                         | What changes                                                      |
| --------------- | ------------------------------- | ----------------------------------------------------------------- |
| Theme           | Dark, Light, System             | `color-scheme`                                                    |
| Contrast        | System, Standard, High          | Interface tokens. Text reaches at least 7:1                       |
| Text size       | Default, Small, Large, Larger   | Root size: 100%, 93.75%, 112.5%, 125%. Use rem for sizes          |
| Font            | Geist, System, Legible          | `--font-sans`. Legible is Atkinson Hyperlegible Next              |
| Link underlines | On hover, Always                | `quiet-link`                                                      |
| Density         | Comfortable, Compact            | `--row-space`, `--section-space`, `--header-space`                |
| Page width      | Full, Centered                  | `--gutter`. Lines still run to the edges                          |
| Sidebar         | Expanded, Collapsed             | `--sidebar-width`                                                 |
| Guide marks     | Shown, Hidden                   | The + on crossings                                                |
| Motion          | System, Reduced, Full           | Everything that moves. A rule in `globals.css` stops them |
| Cursor          | Arrow, Hand                     | Buttons, options, and menu items                                  |
| Dates           | Relative, Exact                 | `DateTime`                                                        |

**Search.** At the top right of the page header, 320px wide, full width on phones. `/` focuses it and Escape clears it.

- Sections that don't match are hidden. Matching words are marked, and settings found inside a section are listed under its description. In Appearance, only the matching rows stay.
- No match shows one line that repeats the search, with "Clear search".
- A link to a section clears the search first.

**Account forms.** Changing the email or the password needs the current password. The field for it appears under the email once the email is edited.

- A new password has 15 to 72 characters and is neither the email nor the present one. No rules about capitals or digits. The count is shown while typing.
- After five wrong tries, a warning counts down until the next one is possible. What was typed stays.
- The command that resets a forgotten password is always visible.

**Devices.** One line per device: browser and system, when it was last used, and "This device" on the present one. Signing one out, or all others, asks in place (section 14.1).

**API key.** Masked except for its first and last four characters. Show, copy, an example request, and Regenerate, which asks in place.

## Teams

The approved screens are the reference: team pages reuse `PageHeader`, `Section`, `SummaryStrip`, `DataTable`, `GridFrame`, `Notice`, and `InlineConfirm`. No new kind of container.

**Create a team.** A page of its own in `GridFrame`, with a drawing, the name, and an optional description. An empty name is reported at the field. A new team starts with the empty state for repositories and one line that offers to invite people.

**Members.** One page with four numbers (Members, Admins, Team access only, Invitations), then the members, then the open invitations. Choosing a number shows only those rows.

- Columns: person, email, role, access at GitHub, joined, actions. Roles have an icon and a word.
- "Access at GitHub" counts how many of the team's repositories the person can open there, such as "3 of 5". "Team access only" counts the people with none.
- Members see who is in the team, without email addresses, invitations, or actions.
- Below 47rem of available width each row becomes two lines: the name, then the rest.
- Changing a role, removing a person, and revoking an invitation are asked in the row itself.
- Making someone an admin, handing over the team, and opening the code to everyone need a second confirmation at GitHub. The button says so ("Confirm at GitHub"), and a confirmation that was stopped changes nothing and says that.

**Invite.** "Invite people" opens a form in the page, above the numbers. It has the address, the role, and one primary button. The finished link takes the place of the form, with "Copy link". It is shown only once, and the text says so.

**Accept an invitation.** A public page of its own in `GridFrame`, without the sidebar.

- At the top: the pictures of the inviter and the team, "Join" with the team's name, and who invites.
- Three steps show where the person is: Sign in, Confirm address, Join. Finished ones have a check.
- The address stays partly hidden until GitHub confirms that it is the person's own. Then it is shown whole and marked "Yours". The role is shown only from then on.
- "Before you join" says what the team will see, that nobody can act as the person at GitHub, and that they can leave. Signed out, the page also says which address belongs to Watchtower.
- One primary button per step. Beside it: Decline, and Switch account.
- Another address, a missing permission, no answer from GitHub, already in the team, declined, expired, revoked, used, cut off, and too many attempts each say what happened and offer one way on.

**Team settings.** Sections for General, Code access, Ownership, Leave team, and Archive team. An action that is not possible yet says why in place of its button. An archived team shows one line at the top of each page and offers "Restore team".

**Code access.** The owner chooses between "Everyone in the team", which is the default, and "Only people with access at GitHub". Limiting asks once in place. Opening needs the confirmation at GitHub.

**Activity.** A page under the team's settings for the owner and admins: what changed, details, who, and when, with the filters All, People, Repositories, and Refused. Nobody can change it.

**Code that a person can only read.** The review panel explains why, beside the unavailable button. The draft is kept.

**Messages.** Results appear in the page, under the header. After an action the focus moves to that message, because the control that was used is gone.

---

# 23. Loading, Error and Empty States

Every data-driven page must support:

- Loading.
- Empty.
- Error.
- Success.
- Partial data.
- Permission denied.

Page loads use the crane loader. Parts of a page use the section loader or simple skeletons.

Skeletons must use solid neutral colors.

Avoid animated gradient skeletons.

Errors should provide a clear explanation and an actionable recovery option.

Empty states should tell users what is missing and what they can do next.

---

# 24. Performance and Implementation Rules

The visual system must not compromise performance.

Use:

- Next.js Server Components by default.
- Client Components only where interactivity is needed.
- Lazy loading for large code editors.
- Virtualization for very large file lists.
- Efficient table rendering.
- Optimized data fetching.
- Appropriate caching.
- Stable component boundaries.

Do not turn the entire dashboard into one large Client Component.

The code review editor may use client-side rendering because it requires rich interactions.

---

# 25. Global Design Rules for AI Coding Agents

These instructions are mandatory when generating or modifying application UI.

1. Always follow this design document.
2. Never introduce gradients.
3. Never introduce glows.
4. Never introduce glassmorphism.
5. Never introduce decorative shadows.
6. Never turn every section into a card.
7. Never place every component inside a bordered container.
8. Never create unnecessary floating panels.
9. Never introduce arbitrary accent colors.
10. Never use oversized headings in dashboard pages.
11. Never use excessive rounded corners.
12. Never add decorative animations.
13. Never introduce inconsistent spacing.
14. Never create multiple versions of the same shared component without a reason.
15. Always use the shared color tokens.
16. Always support light and dark themes.
17. Always use subtle separators where needed.
18. Always prioritize the content over decoration.
19. Always preserve accessibility.
20. Always maintain responsive layouts.
21. Always use Radix UI for appropriate accessible interaction primitives.
22. Always ensure that controls have real functional behavior.
23. Always preserve the established design when adding new features.
24. Do not redesign existing pages unnecessarily when implementing a new feature.
25. Do not introduce visual effects that conflict with the flat, cardless design philosophy.
26. Never use a modal. Confirm inline.
27. Never use a radius other than 6px.
28. Never link to a page that does not exist.

## Owner decisions

These look like common patterns, but the project owner asked for them, and each has a reason:

- **Page lines.** They are the real edges of the layout, not a pattern behind the content.
- **Phosphor icons.** Chosen over Lucide for the shipping container and the filled active state. Used only for actions that already have a shared meaning. The logo and drawings are original.
- **Dark by default.** Light and System ship with it and get equal attention.
- **Theme as one row of icons** in the account menu, in place of three rows of text. The settings page keeps its theme cards.
- **Devices are not in the account menu.** They are a section of the settings page.
- **Members see all code of their team**, even without access at GitHub, unless the owner limits it. The page for adding repositories says so before anything is added.

---

# 26. Final Design Definition

checkship must be a modern, professional, flat, cardless, content-first developer application.

Its visual identity should be established through neutral solid backgrounds, a carefully defined light and dark color system, consistent typography, predictable spacing, shallow visual hierarchy, subtle separators, and functional interactive states.

The application should have an attached and collapsible sidebar, a compact workspace header, and a spacious main content area.

Every page should feel like part of the same continuous workspace.

The interface should avoid unnecessary cards, containers, borders, shadows, gradients, glows, glass effects, decorative backgrounds, and excessive animations.

The code review workspace should prioritize code readability, efficient file navigation, and clear review feedback.

The overall result should feel closer to a professional developer workspace than a generic administration dashboard.

**The design principle to preserve throughout the entire project is:**

Build the interface around the content and the work users perform. Use structure, typography, spacing, alignment, and subtle separators to establish hierarchy. Do not use decorative containers or visual effects to manufacture hierarchy.

A component should have a visible background, border, or rounded container only when its function genuinely requires one.

The page itself is the primary surface. Everything else should support the content.
