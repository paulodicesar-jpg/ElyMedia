# ElyMedia

Aplicação web pessoal em **Angular** para organizar, avaliar e acompanhar a sua coleção de **filmes, séries, livros e jogos**, com pesquisa em catálogos externos, tema escuro refinado e backup/restauração portátil em **JSON**.

## Funcionalidades

- **Catálogo e busca integrados:** pesquisa de filmes e séries via **API externa gratuita de filmes (TMDB)**, jogos via **RAWG** e livros, com adição direta à estante ou registo manual de itens.
- **Minha Estante:** organização por categoria, estado, favoritos, notas, críticas pessoais, ordenação e filtros rápidos.
- **Backup e restauração em JSON:** exportação da estante para ficheiro `.json` (`elymedia-backup-AAAA-MM-DD.json`) e importação com validação e fusão de itens guardados.
- **Experiência individual:** foco no diário e na biblioteca pessoal do utilizador.

## Tecnologias e serviços utilizados

- **Front-end:** Angular e TypeScript.
- **Backend / Dados:** **Supabase** para persistência e gestão de dados da aplicação.
- **E-mails:** **EmailJS** para envio de mensagens/notificações por e-mail diretamente do front-end.
- **APIs externas:** integração com **API externa gratuita de filmes (TMDB)** e **RAWG** para consulta de catálogo.

## Capturas de ecrã

### Login
![Login](docs/screenshots/login_elymedia.png)

### Minha Estante
![Minha Estante](docs/screenshots/estante_elymedia.png)

### Explorar Catálogo
![Explorar Catálogo](docs/screenshots/explorar_elymedia.png)

### Perfil
![Perfil](docs/screenshots/perfil_elymedia.png)

## Pré-requisitos
- Node.js compatível com a versão do Angular CLI configurada no projeto (ex.: v22.22.3+, v24.15.0+ ou v26.0.0+)
- npm

## Como rodar localmente

```bash
git clone [https://github.com/paulodicesar-jpg/ElyMedia.git](https://github.com/paulodicesar-jpg/ElyMedia.git)
cd ElyMedia
npm install
npx ng serve --open
