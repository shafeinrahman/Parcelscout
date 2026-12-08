---
name: Monochrome Blueprint Wireframe
colors:
  surface: '#f5faff'
  surface-dim: '#d5dbe1'
  surface-bright: '#f5faff'
  surface-container-lowest: '#ffffff'
  surface-container-low: '#eef4fa'
  surface-container: '#e9eef5'
  surface-container-high: '#e3e9ef'
  surface-container-highest: '#dde3e9'
  on-surface: '#161c21'
  on-surface-variant: '#44474a'
  inverse-surface: '#2b3136'
  inverse-on-surface: '#ecf1f8'
  outline: '#75777b'
  outline-variant: '#c5c6ca'
  surface-tint: '#5b5f63'
  primary: '#0c1014'
  on-primary: '#ffffff'
  primary-container: '#212529'
  on-primary-container: '#888c91'
  inverse-primary: '#c3c7cc'
  secondary: '#585f66'
  on-secondary: '#ffffff'
  secondary-container: '#dce3ec'
  on-secondary-container: '#5e656c'
  tertiary: '#081117'
  on-tertiary: '#ffffff'
  tertiary-container: '#1d262d'
  on-tertiary-container: '#848d95'
  error: '#ba1a1a'
  on-error: '#ffffff'
  error-container: '#ffdad6'
  on-error-container: '#93000a'
  primary-fixed: '#e0e3e8'
  primary-fixed-dim: '#c3c7cc'
  on-primary-fixed: '#181c20'
  on-primary-fixed-variant: '#43474c'
  secondary-fixed: '#dce3ec'
  secondary-fixed-dim: '#c0c7cf'
  on-secondary-fixed: '#151c22'
  on-secondary-fixed-variant: '#41484e'
  tertiary-fixed: '#dbe4ed'
  tertiary-fixed-dim: '#bfc8d0'
  on-tertiary-fixed: '#141d23'
  on-tertiary-fixed-variant: '#3f484f'
  background: '#f5faff'
  on-background: '#161c21'
  surface-variant: '#dde3e9'
typography:
  headline-xl:
    fontFamily: Inter, -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif
    fontSize: 24px
    fontWeight: '600'
    lineHeight: 32px
    letterSpacing: -0.01em
  headline-lg:
    fontFamily: Inter, -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif
    fontSize: 20px
    fontWeight: '600'
    lineHeight: 28px
    letterSpacing: -0.01em
  headline-md:
    fontFamily: Inter, -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif
    fontSize: 16px
    fontWeight: '600'
    lineHeight: 24px
  body-lg:
    fontFamily: Inter, -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif
    fontSize: 15px
    fontWeight: '400'
    lineHeight: 22px
  body-md:
    fontFamily: Inter, -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif
    fontSize: 14px
    fontWeight: '400'
    lineHeight: 20px
  body-sm:
    fontFamily: Inter, -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif
    fontSize: 12px
    fontWeight: '400'
    lineHeight: 16px
  label-md:
    fontFamily: Inter, -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif
    fontSize: 12px
    fontWeight: '600'
    lineHeight: 16px
    letterSpacing: 0.02em
  label-sm:
    fontFamily: Inter, -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif
    fontSize: 11px
    fontWeight: '500'
    lineHeight: 14px
    letterSpacing: 0.03em
  mono-data:
    fontFamily: monospace
    fontSize: 12px
    fontWeight: '400'
    lineHeight: 16px
rounded:
  sm: 0.125rem
  DEFAULT: 0.25rem
  md: 0.375rem
  lg: 0.5rem
  xl: 0.75rem
  full: 9999px
spacing:
  gutter: 1rem
  margin: 1.5rem
  space-xs: 0.25rem
  space-sm: 0.5rem
  space-md: 0.75rem
  space-lg: 1rem
  space-xl: 1.5rem
---

## Brand & Style

This design system serves as an unopinionated, structural blueprint for the ParcelScout desktop web application. Its purpose is structural clarity, information hierarchy verification, and layout validation prior to visual fidelity application. 

The aesthetic is strictly utilitarian, functional, and devoid of cosmetic styling:
- **Design Style:** Structural Wireframe / High-Density Minimalist.
- **Emotional Intent:** Neutrality, clarity, focus on spatial relationships, workflows, and dense real estate data.
- **Visual Tenets:** Pure greyscale execution, 1px structural framing, zero decorative gradients, no ambient or drop shadows, and zero saturated accent colors. Every element represents layout mass, functional priority, and spatial rhythm without stylistic distraction.

## Colors

The system uses an absolute monochrome palette engineered around standard wireframe grayscale tiers:

- **Canvas & Base:** `#ffffff` serves as the primary canvas for maximum contrast.
- **Surface Fill Tiers:**
  - Surface 1 (Panels, Navbars, Sidebars): `#f8f9fa`
  - Surface 2 (Cards, Interactive Wells, Data Table Headers): `#f1f3f5`
  - Surface 3 (Hover States, Inactive Pill Fills): `#e9ecef`
- **Structural Wire Borders:**
  - Dominant Grid Lines & Element Containers: `#ced4da` (1px solid)
  - Interactive Focus / High-Contrast Section Dividers: `#adb5bd` (1px solid)
- **Text & Foreground Hierarchy:**
  - Primary (Headlines, Field Text, High Priority Data): `#212529`
  - Secondary (Labels, Metadata, Section Headers): `#495057`
  - Tertiary / Placeholder (Ghost text, Helper cues, Breadcrumb dividers): `#6c757d`
- **Interactive State Conventions:**
  - Primary Button Fill: `#212529` with `#ffffff` text.
  - Secondary / Outline Button: `#ffffff` fill, 1px `#ced4da` border, `#212529` text.
  - Disabled Elements: `#f8f9fa` background, `#adb5bd` border, `#6c757d` text.

## Typography

Typography relies on a highly neutral system stack fronted by Inter. It avoids heavy display sizes to emulate density-appropriate desktop enterprise software.

- **Scale Constraints:** The desktop hierarchy caps at 24px (`headline-xl`). ParcelScout relies heavily on rapid table scanning, multi-column analytics, and mapping overlays where display type causes unnecessary layout bloat.
- **Weights:** Restricted strictly to `400` (Regular), `500` (Medium for auxiliary labels), and `600` (Semi-bold for headers and interactive affordances).
- **Data Attributes:** Parcel IDs, coordinates, and area measurements use a standard monospace fallback for exact tabular alignment.

## Layout & Spacing

The layout is built for complex desktop workflows:
- **Structural Model:** Fluid interior with a collapsible 240px utility sidebar, persistent 56px top header bar, and split-pane canvas (e.g., map/list multi-view).
- **Grid:** 12-column grid utilizing a base 8px system with 4px sub-intervals for dense data displays. Gutters are fixed at 16px (`1rem`) to keep panels unified.
- **Section Margins:** 24px (`1.5rem`) outer margin on main data views; edge-to-edge docking for spatial maps and table matrices.
- **Component Spacing:** Component internal padding uses compact steps (`space-xs` = 4px, `space-sm` = 8px, `space-md` = 12px) to maximize on-screen information density.

## Elevation & Depth

Visual hierarchy is communicated strictly via tonal fills and 1px structural strokes. Box-shadows, blurred layers, and lighting models are completely prohibited.

- **Level 0 (Base Canvas):** Pure white (`#ffffff`).
- **Level 1 (Panels & Sidebar Rail):** Flat `#f8f9fa` with a 1px solid `#ced4da` border separating it from the canvas.
- **Level 2 (Cards & Active Data Modules):** Pure `#ffffff` fill floating over `#f8f9fa` panels, or `#f1f3f5` fill over `#ffffff` canvas, surrounded by a 1px solid `#ced4da` stroke.
- **Level 3 (Modals, Overlays, Dropdowns):** `#ffffff` background with an intensified 1px border using `#adb5bd`. Modal backdrops use an untextured flat 40% opacity black fill without blur (`rgba(0, 0, 0, 0.4)`).

## Shapes

The design system uses subtle, understated corners to establish a clean, engineered architectural appearance.

- **Base Radius:** 2px to 4px (`roundedness: 1`) on interactive inputs, cards, panels, and buttons.
- **Internal Micro-elements:** 2px radius on checkboxes, badges, and small indicators.
- **Pill Shapes:** Strictly prohibited. All badges, chips, and tag placeholders are rectangular with 2px corner radii to maintain a rigid wireframe cadence.

## Components

### Buttons
- **Primary:** `#212529` background, `#ffffff` text, 2px border-radius, no shadow. Height: 32px or 36px. Padding: 0 12px.
- **Secondary (Wire Outline):** `#ffffff` background, 1px solid `#ced4da` border, `#212529` text. Hover state: `#f8f9fa` background.
- **Tertiary / Flat:** Transparent background, no border, `#495057` text. Hover state: `#f1f3f5` fill.

### Input Fields & Controls
- **Text Inputs & Dropdowns:** 1px solid `#ced4da`, `#ffffff` fill, 2px border radius, 32px height. Text: `#212529`, Placeholder: `#6c757d`. Focus state: 1px solid `#212529` outline (no glowing rings).
- **Checkboxes & Radios:** 14px x 14px, 1px solid `#ced4da`, 2px radius for checkboxes; full round for radio wireframes. Checked state displays a solid `#212529` interior fill or an elemental geometric `X`.

### Cards & Data Panels
- **Container Structure:** Flat `#ffffff` fill with 1px `#ced4da` border.
- **Card Header:** `#f8f9fa` fill, 1px `#ced4da` bottom border, padded with 8px vertical and 12px horizontal margins.
- **Empty States / Placeholder Wells:** `#f8f9fa` fill with a dashed 1px `#adb5bd` perimeter and centered placeholder text (`#6c757d`).

### Data Tables
- **Header Row:** `#f1f3f5` fill, 1px solid `#ced4da` bottom border, 11px uppercase bold labels (`#495057`).
- **Data Rows:** Alternating row striping optional (pure `#ffffff` to `#f8f9fa`). 1px solid `#f1f3f5` row divider lines. Compact height (32px - 36px).

### Chips & Badges
- **Status Wire Badges:** 1px solid `#adb5bd`, `#ffffff` background, 2px radius, uppercase 11px semi-bold `#495057` text. No colored indicators; variant differences are rendered using text labels (e.g., `[ACTIVE]`, `[PENDING]`, `[ARCHIVED]`).

### Wireframe Placeholders (Images / Maps)
- **Map and Asset Blocks:** Light `#f1f3f5` box with 1px `#ced4da` border, overlaid with a single diagonal crosshair or an centered wireframe icon indicating spatial viewport or parcel imagery.