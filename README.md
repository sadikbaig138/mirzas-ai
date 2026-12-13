# AI Workspace - Angular Frontend

A starter Angular standalone frontend for an AI chat workspace with:
- New chat
- Searchable chat history
- User and assistant message display
- Prompt suggestions
- Loading indicator
- Delete conversation
- Spring Boot REST API integration

## Requirements
- Node.js (current LTS)
- npm

## Run
1. Extract this folder.
2. Run `npm install`.
3. Run `npm start`.
4. Open `http://localhost:4200`.

## Backend contract
The frontend sends:

`POST http://localhost:8080/api/chat/ask`

Request:
```json
{ "message": "Explain Spring Boot microservices" }
```

Expected response:
```json
{ "answer": "..." }
```

Change `apiUrl` in `src/app/services/ai-chat.service.ts` if your backend URL differs.

## Important
This is a frontend starter. Chat history currently lives in component memory and will reset on page refresh.
For persistent history, add backend endpoints and store conversations/messages in MySQL. Configure CORS on Spring Boot for `http://localhost:4200`.
