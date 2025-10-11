# Family Tree Management System

A modern, elegant web-based application for managing and visualizing family trees with collaborative features and document management.

## Features

- **Interactive Family Tree Visualization**: Beautiful, scalable tree display using D3.js
- **User Registration & Authentication**: Secure user accounts with JWT tokens
- **Data Request System**: Users can submit requests to add/modify family data
- **Document Upload**: Support for birth/death certificates, marriage/divorce documents, military records
- **Admin Review System**: Administrators can review, approve, and comment on requests
- **Email Notifications**: Automated notifications for admins and users
- **Graph Database**: Neo4j for efficient relationship storage and querying
- **Cloud Storage**: Amazon S3 for secure document storage

## Architecture

- **Frontend**: React with D3.js for visualization
- **Backend**: Node.js with Express.js RESTful API
- **Database**: Neo4j (graph database for relationships)
- **Storage**: Amazon S3 (document storage)
- **Authentication**: JWT-based authentication

## Prerequisites

- Node.js (v16 or higher)
- Neo4j (v4.4 or higher)
- AWS Account with S3 access
- SMTP server for email notifications

## Installation

### 1. Clone the repository
```bash
git clone https://github.com/yourusername/family-tree.git
cd family-tree
```

### 2. Set up environment variables

#### Backend (.env)
```bash
cd backend
cp .env.example .env
# Edit .env with your configuration
```

#### Frontend (.env)
```bash
cd ../frontend
cp .env.example .env
# Edit .env with your configuration
```

### 3. Install dependencies

#### Backend
```bash
cd backend
npm install
```

#### Frontend
```bash
cd ../frontend
npm install
```

### 4. Set up Neo4j database
- Install and start Neo4j
```$ docker run \
    --restart always \
    --publish=7474:7474 --publish=7687:7687 \
    --env NEO4J_AUTH=neo4j/password123 \
    --volume=/home/sfeltner/family-tree/family-tree/testing-data:/data \
    neo4j:2025.08.0
```
- Create a new database for the project
- Update connection details in backend/.env

### 5. Set up AWS S3
- Create an S3 bucket for document storage
- Configure IAM user with appropriate permissions
- Update AWS credentials in backend/.env

## Running the Application

### Development Mode

#### Start Backend Server
```bash
cd backend
npm run dev
# Server runs on http://localhost:5000
```

#### Start Frontend Development Server
```bash
cd frontend
npm start
# Application runs on http://localhost:3000
```

### Production Mode

#### Build Frontend
```bash
cd frontend
npm run build
```

#### Start Production Server
```bash
cd backend
npm start
```

## License

This project is licensed under the Apache License 2.0 - see the LICENSE file for details.
