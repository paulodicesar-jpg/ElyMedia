import { Component, inject } from '@angular/core';
import { ActivatedRoute, RouterLink, Routes } from '@angular/router';

@Component({
  selector: 'app-login-placeholder',
  standalone: true,
  imports: [RouterLink],
  template: `
    <section class="page-card">
      <h1>Entrar no ElyMedia</h1>
      <p>Tela de acesso restaurada. Continue para explorar o catálogo ou acessar a comunidade.</p>
      <a class="btn-primary" routerLink="/explorar">Ir para Explorar</a>
    </section>
  `
})
export class LoginPlaceholderComponent {}

@Component({
  selector: 'app-explore-placeholder',
  standalone: true,
  template: `
    <section class="page-card">
      <h1>Explorar Catálogo</h1>
      <p>Pesquise livros, jogos ou filmes e salve diretamente na sua estante.</p>
      <div class="tabs">
        <button type="button" class="tab active">Livros</button>
        <button type="button" class="tab">Jogos</button>
        <button type="button" class="tab">Filmes</button>
      </div>
      <input class="search-input" type="text" placeholder="Digite o nome de um livro ou autor..." />
    </section>
  `
})
export class ExplorePlaceholderComponent {}

@Component({
  selector: 'app-wall-placeholder',
  standalone: true,
  template: `
    <section class="page-card">
      <h1>Mural</h1>
      <p>Feed e atualizações da comunidade ElyMedia.</p>
    </section>
  `
})
export class WallPlaceholderComponent {}

@Component({
  selector: 'app-shelf-placeholder',
  standalone: true,
  template: `
    <section class="page-card">
      <h1>Minha Estante</h1>
      <p>Seus itens salvos aparecerão aqui.</p>
    </section>
  `
})
export class ShelfPlaceholderComponent {}

@Component({
  selector: 'app-community-placeholder',
  standalone: true,
  imports: [RouterLink],
  template: `
    <section class="page-card">
      <h1>Comunidade & Chat</h1>
      <p>Área de membros e mensagens diretas restaurada.</p>
      <a class="btn-secondary" [routerLink]="['/perfil', 'membro-demo']">Ver Perfil de Exemplo</a>
    </section>
  `
})
export class CommunityPlaceholderComponent {}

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
  { path: 'explorar', component: ExplorePlaceholderComponent },
  { path: 'mural', component: WallPlaceholderComponent },
  { path: 'estante', component: ShelfPlaceholderComponent },
  { path: 'minha-estante', redirectTo: 'estante', pathMatch: 'full' },
  { path: 'comunidade', component: CommunityPlaceholderComponent },
  { path: 'perfil/:id', component: ProfilePlaceholderComponent },
  { path: '', redirectTo: 'explorar', pathMatch: 'full' },
  { path: '**', redirectTo: 'explorar' }
];