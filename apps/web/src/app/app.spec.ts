import { TestBed } from '@angular/core/testing';
import { App } from './app';

describe('App', () => {
  it('moves the focus to the content with the skip link', async () => {
    const fixture = TestBed.createComponent(App);
    await fixture.whenStable();
    const element = fixture.nativeElement as HTMLElement;
    document.body.appendChild(element); // focus() needs an attached element

    element.querySelector<HTMLAnchorElement>('.skip-link')?.click();

    expect(document.activeElement).toBe(element.querySelector('main'));
    element.remove();
  });
});
