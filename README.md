# StepWitness Draft Recovery

This is an Edge extension for recovering text entered in real web forms. It stores drafts locally in extension session memory. There is no server, account, or AI service.

1. Open Edge and enter `edge://extensions`.
2. Turn on **Developer mode**, select **Load unpacked**, and select this folder (the one containing manifest.json).
3. Open the form's website. From Edge's Extensions menu, open **StepWitness Draft Recovery** and choose **Enable on this site** before typing.
4. If the page loses your entries, return to the same form address in the same tab, open the extension, and choose **Restore empty fields**. Review the restored entries and submit normally.
5. Use **Clear this draft** after finishing. **Disable on this site** clears drafts for that origin and stops capture there.

Drafts survive reloads in the same tab. Closing that tab, restarting Edge, or reloading the extension clears its session drafts. It cannot recover entries typed before being enabled. It supports standard text inputs and text areas in the main page. It skips passwords and fields whose labels suggest sensitive information. File uploads, drop-downs, checkboxes, embedded frames, and custom editors need separate handling. Avoid enabling on forms that collect sensitive information.

Test with harmless sample data first. Type into a regular text field, refresh, then restore the draft. The SRM portal has not been verified in an authenticated session.
