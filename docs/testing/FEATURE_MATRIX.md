# FEATURE_MATRIX.md — Requirements & Implementation Tracker

Status legend: `Planned` | `In Progress` | `Implemented` | `Tested` | `Manually verified` | `Partially implemented` | `Blocked` | `Not applicable`

---

## Core Features (40 Required MVP / Core Product Features)

| ID | Feature | Target Phase | Status | Files | Automated Tests | Manual / Browser Verified |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| CORE-01 | Upload receipt and invoice images | Phase 6 | Planned | — | No | No |
| CORE-02 | Drag-and-drop file support | Phase 6 | Planned | — | No | No |
| CORE-03 | Camera capture support where available | Phase 6 | Planned | — | No | No |
| CORE-04 | PDF document support | Phase 7 | Planned | — | No | No |
| CORE-05 | Multiple document processing | Phase 6–7 | Planned | — | No | No |
| CORE-06 | Image preview | Phase 6 | Planned | — | No | No |
| CORE-07 | Image rotation and cropping | Phase 6 | Planned | — | No | No |
| CORE-08 | Image quality assessment | Phase 7 | Planned | — | No | No |
| CORE-09 | OCR text extraction | Phase 7 | Planned | — | No | No |
| CORE-10 | Structured field extraction | Phase 8 | Planned | — | No | No |
| CORE-11 | Merchant name extraction | Phase 8 | Planned | — | No | No |
| CORE-12 | Invoice number extraction | Phase 8 | Planned | — | No | No |
| CORE-13 | Date extraction | Phase 8 | Planned | — | No | No |
| CORE-14 | Currency extraction | Phase 8 | Planned | — | No | No |
| CORE-15 | Subtotal extraction | Phase 8 | Planned | — | No | No |
| CORE-16 | Tax extraction | Phase 8 | Planned | — | No | No |
| CORE-17 | Discount extraction | Phase 8 | Planned | — | No | No |
| CORE-18 | Total extraction | Phase 8 | Planned | — | No | No |
| CORE-19 | Line-item extraction | Phase 8 | Planned | — | No | No |
| CORE-20 | Original document source highlighting | Phase 8 | Planned | — | No | No |
| CORE-21 | Manual field editing | Phase 8 | Planned | — | No | No |
| CORE-22 | Arithmetic verification | Phase 9 | Planned | — | No | No |
| CORE-23 | Duplicate document detection | Phase 9 / 11 | Planned | — | No | No |
| CORE-24 | Transaction CSV import | Phase 11 | Planned | — | No | No |
| CORE-25 | Transaction reconciliation | Phase 11 | Planned | — | No | No |
| CORE-26 | Unmatched transaction identification | Phase 11 | Planned | — | No | No |
| CORE-27 | Confidence and uncertainty indicators | Phase 8 / 17 | Planned | — | No | No |
| CORE-28 | Human review workflow | Phase 9 / 11 | Planned | — | No | No |
| CORE-29 | CSV export (formula-safe) | Phase 10 | Planned | — | No | No |
| CORE-30 | Excel export (formula-safe) | Phase 10 | Planned | — | No | No |
| CORE-31 | JSON export | Phase 10 | Planned | — | No | No |
| CORE-32 | Local document history with explicit consent | Phase 10 | Planned | — | No | No |
| CORE-33 | Clear all local data | Phase 10 | Planned | — | No | No |
| CORE-34 | Sample document playground | Phase 6 / 10 | Planned | — | No | No |
| CORE-35 | Anonymous user feedback | Phase 15 | Planned | — | No | No |
| CORE-36 | Public benchmark dashboard | Phase 19 | Planned | — | No | No |
| CORE-37 | Mobile responsive interface (320px–1920px) | Phase 4 / 6 | Planned | — | No | No |
| CORE-38 | Keyboard accessibility (WCAG 2.2 AA) | Phase 4 / 6 | Planned | — | No | No |
| CORE-39 | Dark and light theme | Phase 4 / 5 | Tested | `frontend/src/hooks/useTheme.tsx`, `frontend/src/hooks/themeContext.ts`, `frontend/src/index.css` | Yes (Vitest) | No |
| CORE-40 | Offline-capable core workflow | Phase 10 | Planned | — | No | No |

---

## Advanced Features (20 Post-MVP Features)

| ID | Feature | Target Phase | Status |
| :--- | :--- | :--- | :--- |
| ADV-01 | ML-based document classification | Phase 18 | Planned |
| ADV-02 | ML-based confidence calibration | Phase 17 | Planned |
| ADV-03 | Learned transaction matching | Phase 17 / 24 | Planned |
| ADV-04 | Multilingual OCR | Phase 19+ | Planned |
| ADV-05 | Multi-currency document support | Phase 9 / 11 | Planned |
| ADV-06 | AI-assisted document question answering | Phase 20 | Planned |
| ADV-07 | Semantic document retrieval | Phase 20 | Planned |
| ADV-08 | Optional vision-language model integration | Phase 20 | Planned |
| ADV-09 | Optional LLM integration | Phase 20 | Planned |
| ADV-10 | Agentic document processing (LangGraph) | Phase 21 | Planned |
| ADV-11 | Model comparison playground | Phase 19 | Planned |
| ADV-12 | Automated evaluation pipelines | Phase 19 / 22 | Planned |
| ADV-13 | Model performance drift monitoring | Phase 22 | Planned |
| ADV-14 | Data quality monitoring | Phase 22 | Planned |
| ADV-15 | Developer API (FastAPI) | Phase 12 | Planned |
| ADV-16 | Docker-based self-hosting | Phase 5 / 25 | Planned |
| ADV-17 | Progressive Web App support | Phase 25+ | Planned |
| ADV-18 | Duplicate detection across visually different images | Phase 18 / 24 | Planned |
| ADV-19 | Active learning using explicitly contributed data | Phase 22+ | Planned |
| ADV-20 | Batch-processing optimization | Phase 24 | Planned |
