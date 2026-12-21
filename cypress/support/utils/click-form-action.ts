/**
 * Press and release at the same screen position to catch a moving form action.
 * @param selector The Save button or Cancel link to activate.
 */
export function clickFormAction(selector: string): void {
  cy.get(selector)
    .should('be.visible')
    .then(async ([action]) => {
      action.scrollIntoView({ block: 'nearest' });
      const view = action.ownerDocument.defaultView!;
      // Cypress masks window.frameElement. Use the matching frame to include runner scaling and offsets.
      const frame = Array.from(view.parent.document.querySelectorAll('iframe'))
        .find((item) => item.contentWindow === view)!
        .getBoundingClientRect();
      const bounds = action.getBoundingClientRect();
      const x = frame.left + ((bounds.left + bounds.width / 2) * frame.width) / view.innerWidth;
      const y = frame.top + ((bounds.top + bounds.height / 2) * frame.height) / view.innerHeight;
      const mouse = (type: string) =>
        Cypress.automation('remote:debugger:protocol', {
          command: 'Input.dispatchMouseEvent',
          params: { type, x, y, button: 'left', clickCount: 1 },
        });
      await mouse('mouseMoved');
      await mouse('mousePressed');
      const pressed = action.getBoundingClientRect();
      await mouse('mouseReleased');
      // The GOV.UK button depresses by its 2px shadow while held.
      expect(pressed.top, 'action position during click').to.be.closeTo(bounds.top, 2);
    });
}
