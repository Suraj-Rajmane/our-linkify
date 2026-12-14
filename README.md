# Our-Linkify

A backend-focused social media application built with Node.js, Express.js, MongoDB, and Socket.IO. It provides authentication, social networking, post and feed management, and real-time one-to-one and group messaging.

- **GitHub:** https://github.com/Suraj-Rajmane/our-linkify
- **Deployed API:** https://our-linkify-0oq3.onrender.com
- **Database:** MongoDB Atlas

> Our-Linkify is primarily a REST API and real-time backend. The supplied Postman collection can be used to explore and test its API.

## Features

### Authentication and account management
- User registration and login.
- Password hashing with bcrypt.
- JWT authentication with access and refresh tokens.
- Access token returned in the response; refresh token stored in an HTTP-only cookie.
- Access-token refresh and logout endpoints.
- Password reset through an email link containing a time-limited reset token.
- Email delivery through Amazon Simple Email Service (SES).

### Social networking
- Public and private account behavior.
- Follow and unfollow users.
- Follow requests for private accounts, with accept and reject actions.
- View followers and following lists.

### Posts and feed
- Create and delete posts.
- Upload post media using Multer.
- Like and unlike posts.
- Add comments and replies.
- Retrieve the authenticated user's posts.
- Retrieve a home feed containing posts from followed users.

### Real-time messaging
- One-to-one and group chats.
- Real-time messaging with Socket.IO.
- Online/offline presence and typing indicators.
- Message status tracking: **sent, delivered, and seen**.

### Infrastructure
- Feature-based modular organization.
- Authentication middleware for protected routes.
- Centralized error handling.
- Logging with Winston and MongoDB transport.
- Security headers with Helmet, CORS configuration, and response compression.

## Technology stack

| Area | Technologies |
|---|---|
| Runtime | Node.js |
| Backend | Express.js 5 |
| Database / ODM | MongoDB Atlas, Mongoose |
| Authentication | JSON Web Tokens, bcrypt, cookie-parser |
| Real-time communication | Socket.IO |
| Email | Amazon SES, AWS SDK for JavaScript |
| File uploads | Multer |
| Logging | Winston, winston-mongodb |
| Security | Helmet, CORS |
| Performance middleware | Compression |
| Configuration | dotenv |
| Deployment | Render |

## Architecture

```mermaid
flowchart TD
    Client[API Client / Postman] --> API[Express Application]
    API --> Routes[Route Registration]
    Routes --> Auth[Authentication Middleware]
    Auth --> Modules[Feature Modules]
    Modules --> User[User Module]
    Modules --> Post[Post Module]
    Modules --> Chat[Chat Module]
    Modules --> Message[Message Module]
    User --> DB[(MongoDB Atlas)]
    Post --> DB
    Chat --> DB
    Message --> DB
    User --> SES[Amazon SES]
    Post --> Upload[Multer Upload Handling]
    API <--> Socket[Socket.IO Server]
    Socket --> Chat
    Socket --> Message
    API --> Logs[Winston Logging]
    Modules --> Logs
```

## Project structure

Based on the visible project layout. Feature folders under `src/modules` follow a similar modular organization; the exact files can vary by module.

```text
our-linkify/
├── logs/
├── src/
│   ├── config/
│   │   ├── amazon-ses.js
│   │   ├── logger.js
│   │   └── multer-upload.js
│   ├── linkify-testing-app/
│   ├── logs/
│   │   └── errors.log
│   ├── middlewares/
│   │   └── auth.js
│   ├── modules/
│   │   ├── chat/
│   │   ├── message/
│   │   ├── post/
│   │   └── user/
│   │       ├── user.controller.js
│   │       ├── user.model.js
│   │       └── user.routes.js
│   ├── startups/
│   │   ├── db.js
│   │   ├── prod.js
│   │   ├── routes.js
│   │   └── socket.js
│   └── uploads/
├── .gitignore
├── index.js
├── package.json
└── package-lock.json
```

- `config/`: Amazon SES, logger, and Multer configuration.
- `middlewares/`: shared middleware, including authentication.
- `modules/`: feature modules for users, posts, chats, and messages.
- `startups/`: database initialization, production setup, route registration, and Socket.IO setup.
- `uploads/`: uploaded files.
- `logs/`: application log output.

## Authentication flow

The access token is returned in the login response. The refresh token is stored in an HTTP-only cookie.

```mermaid
sequenceDiagram
    participant Client
    participant API as Express API
    participant DB as MongoDB

    Client->>API: POST /api/user/login
    API->>DB: Validate user
    DB-->>API: User record
    API-->>Client: Access token + refresh-token cookie
    Client->>API: Protected request with access token
    API->>API: Authentication middleware validates token
    API-->>Client: Protected resource
    Client->>API: POST /api/user/refresh with cookie
    API->>API: Validate refresh token
    API-->>Client: New access token
```

For protected endpoints, send the access token in the `Authorization` header using the format expected by the API (for example, `Bearer <ACCESS_TOKEN>`). The refresh endpoint relies on the refresh-token cookie, so the API client must retain and send cookies.

## Real-time messaging

Socket.IO supports real-time chat functionality alongside the REST API. The application supports one-to-one and group conversations, presence, typing indicators, and message status updates.

```mermaid
flowchart TD
    Sender[Sender Client] -->|Connect / send message| Server[Socket.IO Server]
    Server --> Logic[Chat and Message Logic]
    Logic --> DB[(MongoDB)]
    DB --> Logic
    Logic -->|Message event| Receiver[Recipient Client]
    Receiver -->|Delivery / seen acknowledgement| Server
    Server -->|Presence and typing events| Sender
    Server -->|Presence and typing events| Receiver
```

Message status is tracked through **sent**, **delivered**, and **seen**. Exact Socket.IO event names and payload schemas are not included because they are not present in the supplied Postman collection.

## API documentation

The endpoints below are present in the supplied Postman collection. Paths are relative to the selected base URL.

### Base URLs

| Environment | Base URL |
|---|---|
| Local | `http://localhost:3000` |
| Deployed | `https://our-linkify-0oq3.onrender.com` |

### Users

| Method | Endpoint | Description | Authentication |
|---|---|---|---|
| POST | `/api/user` | Register a user | No |
| POST | `/api/user/login` | Log in | No |
| POST | `/api/user/refresh` | Refresh access token using refresh cookie | Refresh cookie |
| POST | `/api/user/logout` | Log out | Session/authentication flow |
| GET | `/api/user` | Get logged-in user's details | Yes |
| POST | `/api/user/request-reset-password` | Request password-reset email | No |
| POST | `/api/user/reset-password` | Reset password using reset token | No |
| POST | `/api/user/:userId/follow` | Follow a user or create a follow request | Yes |
| POST | `/api/user/:userId/unfollow` | Unfollow a user | Yes |
| POST | `/api/user/accept-request/:requestId` | Accept a follow request | Yes |
| POST | `/api/user/reject-request/:requestId` | Reject a follow request | Yes |
| GET | `/api/user/:userId/followers` | Get a user's followers | Yes |
| GET | `/api/user/:userId/following` | Get a user's following list | Yes |

### Posts

| Method | Endpoint | Description | Authentication |
|---|---|---|---|
| POST | `/api/posts` | Create a post; Postman uses `multipart/form-data` with a `media` file field | Yes |
| GET | `/api/posts/myposts` | Get the logged-in user's posts | Yes |
| GET | `/api/posts/following` | Get the home feed from followed users | Yes |
| DELETE | `/api/posts/:postId` | Delete a post | Yes |
| PATCH | `/api/posts/:postId/like` | Like or unlike a post | Yes |
| POST | `/api/posts/:postId/comments` | Add a comment | Yes |
| POST | `/api/posts/:postId/comments/:commentId/replies` | Add a reply | Yes |
| DELETE | `/api/posts/:postId/comments/:commentId` | Delete a comment | Yes |

### Chats

| Method | Endpoint | Description | Authentication |
|---|---|---|---|
| POST | `/api/chats/createChat` | Create a one-to-one chat using `receiverId` | Yes |
| POST | `/api/chats/createGroup` | Create a group using `participants` and `groupName` | Yes |
| POST | `/api/chats/sendMessages` | Send a message using `chatId` and `content` | Yes |

> The exported Postman collection does not contain saved response examples, so response payloads and status codes are not specified here. It also does not enumerate Socket.IO events. Refer to the source code for those details.

## Getting started

### Prerequisites
- Node.js and npm.
- A MongoDB database (MongoDB Atlas is used by the deployed application).
- AWS credentials and an appropriately configured/verified Amazon SES sender if testing email functionality.

### 1. Clone the repository

```bash
git clone https://github.com/Suraj-Rajmane/our-linkify.git
cd our-linkify
```

### 2. Install dependencies

```bash
npm install
```

### 3. Configure environment variables

Create a `.env` file and provide values for the variables used by the application:

```env
DB=<YOUR_MONGODB_CONNECTION_STRING>
ACCESS_TOKEN_KEY=<YOUR_ACCESS_TOKEN_SECRET>
REFRESH_TOKEN_KEY=<YOUR_REFRESH_TOKEN_SECRET>
AWS_REGION=<YOUR_AWS_REGION>
AWS_ACCESS_KEY=<YOUR_AWS_ACCESS_KEY>
AWS_SECRET_KEY=<YOUR_AWS_SECRET_KEY>
AWS_EMAIL=<YOUR_VERIFIED_SES_SENDER_EMAIL>
```

These variable names match the project's current configuration. Do not commit `.env` or share real credentials.

### 4. Start the application

From the directory containing the application's `index.js` entry point:

```bash
node index.js
```

For development with Nodemon:

```bash
nodemon index.js
```

The supplied Postman collection uses port `3000` for local requests. Ensure the application is configured to listen on the port you use.

## Testing with Postman

Import the `our-linkify` Postman collection into Postman. Requests are grouped into `users`, `posts`, and `chats`.

1. Select the local or deployed base URL.
2. Register a user and log in.
3. Use the returned access token in the `Authorization` header for protected endpoints.
4. Retain cookies in Postman's cookie jar for refresh-token requests.
5. Replace example IDs and local file paths in requests with IDs and files from your own test data.

## Deployment

The backend is deployed on Render and uses MongoDB Atlas.

- **API base URL:** https://our-linkify-0oq3.onrender.com
- **Source code:** https://github.com/Suraj-Rajmane/our-linkify

## Environment variable reference

| Variable | Purpose |
|---|---|
| `DB` | MongoDB connection string |
| `ACCESS_TOKEN_KEY` | Secret used to sign access tokens |
| `REFRESH_TOKEN_KEY` | Secret used to sign refresh tokens |
| `AWS_REGION` | AWS region for SES |
| `AWS_ACCESS_KEY` | AWS access key for the SES integration |
| `AWS_SECRET_KEY` | AWS secret key for the SES integration |
| `AWS_EMAIL` | Sender email configured for SES |

## Security notes

- Keep `.env` and credentials out of version control.
- Use strong, unique JWT signing secrets.
- Do not put real user credentials or production secrets in shared Postman examples.
- Configure MongoDB Atlas network access and database credentials carefully.
- Use appropriate production settings for cookies, CORS, and HTTPS.

---

This README documents features and routes confirmed by the project details and the supplied Postman collection. Where the collection does not provide response examples or Socket.IO event names, those details are intentionally left unspecified rather than guessed.
