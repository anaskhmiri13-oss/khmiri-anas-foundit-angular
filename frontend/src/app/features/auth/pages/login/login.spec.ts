import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { Login } from './login';

describe('Login', () => {
  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [Login],
      providers: [provideRouter([])],
    }).compileComponents();
  });

  it('shows an error for an invalid email', async () => {
    const fixture = TestBed.createComponent(Login);
    await fixture.whenStable();

    fixture.componentInstance.form.patchValue({
      email: 'pas-un-email',
      password: 'motdepasse123',
    });
    fixture.componentInstance.onSubmit();
    fixture.detectChanges();

    expect(fixture.componentInstance.submitted()).toBe(false);
    expect(fixture.nativeElement.textContent).toContain(
      'adresse e-mail valide'
    );
  });

  it('accepts a valid credentials form', async () => {
    const fixture = TestBed.createComponent(Login);
    await fixture.whenStable();

    fixture.componentInstance.form.patchValue({
      email: 'anas@example.com',
      password: 'motdepasse123',
    });
    fixture.componentInstance.onSubmit();
    fixture.detectChanges();

    expect(fixture.componentInstance.submitted()).toBe(true);
    expect(fixture.nativeElement.textContent).toContain('Formulaire valide');
  });
});
