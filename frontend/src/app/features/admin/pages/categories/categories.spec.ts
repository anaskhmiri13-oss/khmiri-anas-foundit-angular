import { HttpTestingController } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { vi } from 'vitest';
import { API_URL, provideApiTesting } from '../../../../../testing/api-testing';
import { AdminCategories } from './categories';

const category = {
  id: 'category-1', name: 'Électronique', description: 'Appareils', isActive: true,
  createdAt: '2026-01-01T00:00:00.000Z', updatedAt: '2026-01-01T00:00:00.000Z',
};

describe('AdminCategories', () => {
  let http: HttpTestingController;
  let fixture: ComponentFixture<AdminCategories>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [AdminCategories],
      providers: [provideRouter([]), ...provideApiTesting()],
    }).compileComponents();
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    http.verify();
    vi.restoreAllMocks();
  });

  function start(items = [category]): void {
    fixture = TestBed.createComponent(AdminCategories);
    fixture.detectChanges();
    http.expectOne(`${API_URL}/categories/admin`).flush({ items });
    fixture.detectChanges();
  }

  function fillForm(name: string, description = ''): void {
    const nameInput = fixture.nativeElement.querySelector('#category-name') as HTMLInputElement;
    nameInput.value = name;
    nameInput.dispatchEvent(new Event('input'));
    const descriptionInput = fixture.nativeElement.querySelector('#category-description') as HTMLTextAreaElement;
    descriptionInput.value = description;
    descriptionInput.dispatchEvent(new Event('input'));
    fixture.detectChanges();
  }

  function submit(): void {
    (fixture.nativeElement.querySelector('form') as HTMLFormElement).dispatchEvent(
      new Event('submit', { bubbles: true, cancelable: true })
    );
    fixture.detectChanges();
  }

  it('loads categories and shows their fields and status', () => {
    fixture = TestBed.createComponent(AdminCategories);
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('Chargement des catégories');
    http.expectOne(`${API_URL}/categories/admin`).flush({ items: [category, { ...category, id: 'inactive-1', name: 'Livres', isActive: false }] });
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('Électronique');
    expect(fixture.nativeElement.textContent).toContain('Appareils');
    expect(fixture.nativeElement.textContent).toContain('Active');
    expect(fixture.nativeElement.textContent).toContain('Livres');
    expect(fixture.nativeElement.textContent).toContain('Inactive');
  });

  it('creates a category', () => {
    start([]);
    fillForm('Livres', 'Romans et essais');
    submit();
    const request = http.expectOne(`${API_URL}/categories`);
    expect(request.request.method).toBe('POST');
    expect(request.request.body).toEqual({ name: 'Livres', description: 'Romans et essais' });
    request.flush({ category: { ...category, id: 'category-2', name: 'Livres' } });
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('Catégorie créée.');
    expect(fixture.nativeElement.textContent).toContain('Livres');
  });

  it('edits a category', () => {
    start();
    (fixture.nativeElement.querySelector('.text-button') as HTMLButtonElement).click();
    fixture.detectChanges();
    fillForm('Électronique et audio', 'Appareils');
    submit();
    const request = http.expectOne(`${API_URL}/categories/${category.id}`);
    expect(request.request.method).toBe('PATCH');
    expect(request.request.body.name).toBe('Électronique et audio');
    request.flush({ category: { ...category, name: 'Électronique et audio' } });
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('Catégorie modifiée.');
  });

  it('activates and deactivates a category', () => {
    start();
    let toggle = Array.from(fixture.nativeElement.querySelectorAll('.text-button'))
      .find((button) => (button as HTMLButtonElement).textContent?.includes('Désactiver')) as HTMLButtonElement;
    toggle.click();
    const deactivate = http.expectOne(`${API_URL}/categories/${category.id}`);
    expect(deactivate.request.body).toEqual({ isActive: false });
    deactivate.flush({ category: { ...category, isActive: false } });
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('Inactive');
    toggle = Array.from(fixture.nativeElement.querySelectorAll('.text-button'))
      .find((button) => (button as HTMLButtonElement).textContent?.includes('Activer')) as HTMLButtonElement;
    toggle.click();
    const activate = http.expectOne(`${API_URL}/categories/${category.id}`);
    expect(activate.request.body).toEqual({ isActive: true });
    activate.flush({ category });
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('Catégorie activée.');
  });

  it('asks for confirmation before deleting and removes the category', () => {
    start();
    vi.spyOn(window, 'confirm').mockReturnValue(true);
    const remove = Array.from(fixture.nativeElement.querySelectorAll('.text-button'))
      .find((button) => (button as HTMLButtonElement).textContent?.includes('Supprimer')) as HTMLButtonElement;
    remove.click();
    const request = http.expectOne(`${API_URL}/categories/${category.id}`);
    expect(request.request.method).toBe('DELETE');
    request.flush(null, { status: 204, statusText: 'No Content' });
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('Catégorie supprimée.');
    expect(fixture.nativeElement.textContent).toContain('Aucune catégorie à afficher.');
  });

  it('explains CATEGORY_IN_USE when deletion is rejected', () => {
    start();
    vi.spyOn(window, 'confirm').mockReturnValue(true);
    const remove = Array.from(fixture.nativeElement.querySelectorAll('.text-button'))
      .find((button) => (button as HTMLButtonElement).textContent?.includes('Supprimer')) as HTMLButtonElement;
    remove.click();
    http.expectOne(`${API_URL}/categories/${category.id}`).flush(
      { error: { code: 'CATEGORY_IN_USE', message: 'Category is still used by reports' } },
      { status: 400, statusText: 'Bad Request' }
    );
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('utilisée par des annonces');
  });

  it('rejects an invalid form without sending a request', () => {
    start([]);
    fillForm('A');
    submit();
    expect(fixture.nativeElement.textContent).toContain('au moins 2 caractères');
    http.expectNone(`${API_URL}/categories`);
  });

  it('shows an API error message', () => {
    start([]);
    fillForm('Livres');
    submit();
    http.expectOne(`${API_URL}/categories`).flush(
      { error: { code: 'CATEGORY_TAKEN', message: 'Category name already exists' } },
      { status: 409, statusText: 'Conflict' }
    );
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('Une catégorie porte déjà ce nom.');
  });
});
