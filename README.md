# ElyMedia

Aplica??o web pessoal em **Angular** para organizar, avaliar e acompanhar a sua cole??o de **filmes, s?ries, livros e jogos**, com pesquisa em cat?logos externos e backup/restaura??o port?til em **JSON**.

## Funcionalidades

- **Cat?logo e busca integrados:** pesquisa de filmes e s?ries via **TMDB**, jogos via **RAWG** e livros, com adi??o direta ? estante ou registo manual de itens.
- **Minha Estante:** organiza??o por categoria, estado, favoritos, notas, cr?ticas pessoais, ordena??o e filtros r?pidos.
- **Backup e restaura??o em JSON:** exporta??o da estante para ficheiro `.json` (`elymedia-backup-AAAA-MM-DD.json`) e importa??o com valida??o e fus?o de itens guardados.
- **Experi?ncia individual:** foco no di?rio e na biblioteca pessoal do utilizador.

## Como correr localmente

```powershell
cd "C:\Users\Paulo Cesar\Desktop\mediavault"
npm install
npx ng serve --open
```

A aplica??o ficar? dispon?vel em `http://localhost:4200/`.

## Build

```powershell
# Desenvolvimento
npx ng build --configuration development

# Produ??o
npx ng build
```
