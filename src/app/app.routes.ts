import { Component, inject } from '@angular/core';
import { ActivatedRoute, RouterLink, Routes } from '@angular/router';
import { CommunityComponent } from './features/community/community.component';
import { ExploreComponent } from './features/explore/explore.component';
import { ShelfComponent } from './features/shelf/shelf.component';
import { WallComponent } from './features/wall/wall.component';

@Component({
  selector: 'app-login-placeholder',
  standalone: true,
  imports: [RouterLink],
  template: `
    <section class="page-card">
      <h1>Entrar no ElyMedia</h1>
      <p>Continue para explorar o catálogo ou acessar a comunidade.</p>
      <a class="btn-primary" routerLink="/explorar">Ir para Explorar</a>
    </section>
  `
})
export class LoginPlaceholderComponent {}

@Component({
  selector: 'app-profile-placeholder',
  standalone: true,
  template: `
    <section class="page-card">
      <h1>Perfil do Membro</h1>
      <p>Identificador na rota: <strong>{{ memberId }}</strong></p>
    </section>
  `
})
export class ProfilePlaceholderComponent {
  private readonly route = inject(ActivatedRoute);
  readonly memberId = this.route.snapshot.paramMap.get('id') ?? 'membro';
}

export const routes: Routes = [
  { path: 'login', component: LoginPlaceholderComponent },
  { path: 'explorar', component: ExploreComponent },
  { path: 'mural', component: WallComponent },
  { path: 'estante', component: ShelfComponent },
  { path: 'minha-estante', redirectTo: 'estante', pathMatch: 'full' },
  { path: 'comunidade', component: CommunityComponent },
  { path: 'perfil/:id', component: ProfilePlaceholderComponent },
  { path: '', redirectTo: 'explorar', pathMatch: 'full' },
  { path: '**', redirectTo: 'explorar' }
];
