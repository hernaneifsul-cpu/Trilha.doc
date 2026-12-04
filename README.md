# Trilha.Doc

Sistema web de gestão de negociações imobiliárias na etapa **pós-proposta**, para imobiliárias de pequeno e médio porte. Centraliza o que hoje fica em grupos de mensagem, planilhas e pastas de e-mail: a trilha da negociação, o checklist de documentos por etapa, o envio de arquivos e um histórico cronológico e auditável.

## O que o sistema faz

- Cadastro da imobiliária, login e controle de acesso por perfil (gestor e corretor).
- Negociação com imóvel, vários compradores e vários vendedores, e responsável.
- Trilha de 6 etapas: Proposta aceita → Reunião de documentos → Análise bancária → Assinatura → Registro em cartório → Concluída.
- Checklist de documentos gerado a partir do tipo (financiamento, FGTS ou à vista), com aprovação e rejeição.
- Upload de PDF, JPG e PNG, com data de emissão e alerta de validade (verde, amarelo e vermelho).
- Histórico imutável com autor, data e hora, e notas livres.
- Painel do gestor: carga por corretor, negociações por etapa e prazos que pedem atenção.

## Tecnologias

React 18 + Vite + TypeScript no front-end; Node.js + Express + TypeScript na API; PostgreSQL com Prisma; Vitest + Supertest nos testes.

## Requisitos

- Node.js 20 ou superior
- PostgreSQL 14 ou superior

## Instalação

### 1. Banco de dados

Crie um banco chamado `trilhadoc` (pgAdmin: *Databases > Create > Database*).

### 2. API

```powershell
cd backend
npm install
Copy-Item .env.example .env      # ajuste DATABASE_URL com o seu usuário e senha
npx prisma migrate dev --name init
```

O histórico precisa ser imutável no banco. Aplique a trava como uma migration própria:

```powershell
npx prisma migrate dev --create-only --name imutabilidade_historico
```

Abra o `migration.sql` criado em `prisma/migrations/..._imutabilidade_historico/`, cole o conteúdo de `prisma/sql/imutabilidade.sql` e salve. Depois:

```powershell
npx prisma migrate dev
npm run db:seed        # etapas e checklists-modelo
npm run dev            # API em http://localhost:3333/api
```

Gere um `JWT_SECRET` aleatório antes de usar fora do seu computador:

```powershell
node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"
```

### 3. Front-end

```powershell
cd frontend
npm install
npm run dev            # http://localhost:5173
```

O front-end chama a API por um proxy do Vite (`/api`), então não há configuração de CORS.

## Primeiro uso

1. Abra `http://localhost:5173` e clique em **Criar conta da imobiliária**. Você vira o gestor.
2. Em **Equipe**, crie um corretor (a senha provisória é trocada no primeiro acesso).
3. Entre como corretor, crie uma **Nova negociação** e acompanhe a trilha: envie os documentos, aprove e avance de etapa.
4. Volte como gestor e veja o **Painel**.

## Testes

```powershell
cd backend
npm run test:unit      # regras puras (prazo, tipo de arquivo): não precisa de banco
```

Os testes de integração usam um banco **separado**, para nunca tocar nos seus dados:

1. Crie o banco `trilhadoc_test`.
2. `Copy-Item .env.test.example .env.test` e ajuste a senha.
3. `npm test`

Os testes recusam rodar se o nome do banco não terminar em `_test`. Eles aplicam as migrations (incluindo a trava do histórico), carregam o seed e cobrem: autenticação e senha provisória, isolamento entre imobiliárias, permissões de gestor e corretor, geração do checklist, bloqueio de avanço, cancelamento, reatribuição, documentos vencidos, download de arquivos e imutabilidade do histórico.

## Regras principais

| Regra | Comportamento |
|---|---|
| Etapas | Lineares: avança uma por vez e pode retornar uma. |
| Avanço | Bloqueado se houver documento obrigatório sem aprovação na etapa atual. |
| Documento | `pendente` → `enviado` → `aprovado`, ou `rejeitado` (com motivo). Um reenvio não apaga os arquivos anteriores. |
| Validade | Vencimento = data de emissão + validade do documento. Vencido não pode ser aprovado. Alerta amarelo a partir de 7 dias (`ALERTA_DIAS`). |
| Alerta de prazo | Vale enquanto a negociação está ativa e antes da etapa de registro. |
| Cancelamento | Exige motivo. A negociação não é apagada. |
| Histórico | Gerado pelo sistema na mesma transação da ação. Sem edição nem exclusão (trigger no banco). |

### Perfis

| | Corretor | Gestor |
|---|---|---|
| Vê negociações | só as suas | todas da imobiliária |
| Cria e altera negociações | sim | não (somente leitura) |
| Reatribui negociações | não | sim |
| Cria corretores e vê o painel | não | sim |

Quem não tem acesso a uma negociação recebe `404`, sem revelar que ela existe.

## API

Todas as rotas ficam em `/api`. A sessão usa cookie `httpOnly` (8 horas).

| Método e rota | Descrição |
|---|---|
| `POST /auth/registrar` · `/auth/login` · `/auth/logout` | Cadastro da imobiliária, entrada e saída |
| `GET /auth/me` · `POST /auth/trocar-senha` | Sessão atual e troca de senha |
| `GET /usuarios` · `POST /usuarios` | Equipe e criação de corretor (gestor) |
| `GET /negociacoes` · `POST /negociacoes` | Listar (filtros `etapa`, `status`, `situacao`) e criar |
| `GET /negociacoes/:id` | Detalhe com itens, prazos e histórico |
| `POST /negociacoes/:id/avancar` · `/retornar` · `/notas` · `/cancelar` | Ações do corretor responsável |
| `POST /negociacoes/:id/responsavel` | Reatribuição (gestor) |
| `POST /negociacoes/:id/itens/:itemId/arquivos` | Envio de arquivo (multipart, campo `arquivo`, opcional `dataEmissao`) |
| `PATCH /negociacoes/:id/itens/:itemId/emissao` · `POST .../aprovar` · `POST .../rejeitar` | Documentos |
| `GET /negociacoes/:id/itens/:itemId/arquivos/:arquivoId` | Download |
| `GET /painel` | Painel do gestor |

## Estrutura

```
trilhadoc/
├── backend/
│   ├── prisma/            schema, seed dos checklists e SQL da trava do histórico
│   ├── src/
│   │   ├── routes/        rotas
│   │   ├── controllers/   HTTP e validação de entrada (Zod)
│   │   ├── services/      regras de negócio (etapas, prazos, permissões, eventos)
│   │   ├── repositories/  acesso ao banco (escopo por imobiliária em um só lugar)
│   │   ├── storage/       armazenamento de arquivos (local, trocável por S3)
│   │   └── middleware/    sessão, perfis, erros, upload
│   └── tests/             testes de integração
└── frontend/src/
    ├── pages/             telas
    ├── components/        design system (Select, Modal, Trilha, Checklist...)
    ├── auth/  api/        sessão e cliente da API
    └── styles/            tokens e estilos (preto e amarelo queimado)
```

## Limites do MVP

Fora do escopo desta versão: recuperação de senha por e-mail, desativação de corretores pela interface, tela para editar os checklists-modelo, armazenamento em nuvem e integrações externas. A estrutura (imobiliária, perfis, eventos tipados e a interface de armazenamento) já está preparada para recebê-los.
