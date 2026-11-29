# ElyMedia

Aplicação web pessoal em **Angular** para organizar, avaliar e acompanhar a sua coleção de **filmes, séries, livros e jogos**, com pesquisa em catálogos externos, tema escuro refinado e backup/restauração portátil em **JSON**.

## Funcionalidades

- **Catálogo e busca integrados:** pesquisa de filmes e séries via **TMDB**, jogos via **RAWG** e livros, com adição direta à estante ou registo manual de itens.
- **Minha Estante:** organização por categoria, estado, favoritos, notas, críticas pessoais, ordenação e filtros rápidos.
- **Backup e restauração em JSON:** exportação da estante para ficheiro `.json` (`elymedia-backup-AAAA-MM-DD.json`) e importação com validação e fusão de itens guardados.
- **Experiência individual:** foco no diário e na biblioteca pessoal do utilizador.

## Capturas de ecrã

### Login
![Login](docs/screenshots/login_elymedia.png)

### Minha Estante
![Minha Estante](docs/screenshots/estante_elymedia.png)

### Explorar Catálogo
![Explorar Catálogo](docs/screenshots/explorar_elymedia.png)

### Perfil
![Perfil](docs/screenshots/perfil_elymedia.png)

## Como correr localmente

```bash
git clone [https://github.com/paulodicesar-jpg/ElyMedia.git](https://github.com/paulodicesar-jpg/ElyMedia.git)
cd ElyMedia
npm install
npx ng serve --open
```

A aplicação ficará disponível em `http://localhost:4200/`.

## Build

```bash
# Desenvolvimento
npx ng build --configuration development

# Produção
npx ng build
```
