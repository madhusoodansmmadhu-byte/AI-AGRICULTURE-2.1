# Repository instructions for GitHub Copilot

Before implementing or modifying a module, read [AGENTS.md](../AGENTS.md), [UI design standards](../docs/UI-DESIGN-SYSTEM.md), [requirements](../docs/PROJECT-REQUIREMENTS.md), [assistant architecture](../docs/AI-ASSISTANT-ARCHITECTURE.md), [roadmap](../docs/DEVELOPMENT-ROADMAP.md) and [verified status](../docs/DEVELOPMENT-STATUS.md).

- Inspect the relevant PNG in `design-references/`. Image 1 covers both common pages, image 2 Farmer authentication, image 3 the Farmer dashboard and image 4 the Buyer experience. Implement real, accessible controls and local artwork.
- Develop only the authorized stage. Review pending decisions with the owner before establishing new requirements, changing the design version or installing a dependency. Preserve working resources and repository history.
- Use HTML, CSS and vanilla JavaScript ES modules, JSON data and locales, localStorage preferences, Web Speech, and the existing Node/Express server and security middleware. Keep Farmer and Buyer folders distinct. The public static root is `public/`.
- Every page uses the global design stylesheet and UI module, shared assistant stylesheet and assistant entry point specified in AGENTS.md. Use the common language manager, page context attributes, semantic guidance keys and all three translations. Check 44px controls, keyboard focus, mobile layouts and untranslated labels.
- Keep credentials and private datasets outside public files. Use clearly identified synthetic verification and market records. Never give placeholder pages protected access or speak confidential values.
- Verify the module and existing entry flow, then update DEVELOPMENT-STATUS.md with files, evidence, limitations and the next stage. Update architectural documentation when its approved behavior changes.
