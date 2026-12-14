# Architecture rules
- Keep per-business third-party credentials encrypted and accessible only through authenticated server handlers; customers must not use the platform owner's credentials.
- Keep growth planning in the Marketing workspace and reuse the existing consent-based agent chat; drafting does not publish ads or execute external actions.
- Keep the Stripe catalog allowlisted on the server and verify signed payment events before provisioning paid access.
- Resolve Lovable asset pointers to the published media origin at build time so exports do not depend on a local Lovable-only endpoint.
- Keep the cover image at its intrinsic aspect ratio and separate portrait text from the photograph to prevent subject cropping.
- Use Zod error issues for validation feedback so authentication remains compatible with the supported security-updated validator.
