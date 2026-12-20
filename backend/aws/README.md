# AWS backend

This deployable API implements the existing `/api` routes with API Gateway HTTP API, Lambda, and DynamoDB. The Lambda validates bearer JWTs, stores password hashes, and uses a DynamoDB conditional update to ensure only one volunteer can claim a pending bundle.

## Deploy

Requirements: an AWS account, AWS CLI credentials with permission to deploy CloudFormation/SAM resources, and AWS SAM CLI.

From this directory:

```powershell
npm.cmd install
sam build
sam deploy --guided
```

Set `FrontendOrigin` to the exact origin hosting the frontend (for example, your Amplify URL). The template creates on-demand DynamoDB tables and a Secrets Manager signing key. Tables are retained if the CloudFormation stack is deleted.

## Connect the frontend

Copy the `ApiUrl` output from the deployment and set the frontend environment variable to that URL with `/api` appended:

```env
VITE_API_URL=https://your-api-id.execute-api.your-region.amazonaws.com/api
```

Restart/rebuild Vite after changing the variable. Locally, the existing default remains `http://localhost:3001/api` for the Express + SQLite backend.

## Optional demo data

Seed the AWS tables only in a development/demo account. This is a one-time operation and fails if the users table is already populated:

```powershell
.\scripts\seed.ps1 -StackName your-sam-stack-name
```

Demo accounts use password `demo123`. Do not seed demo data in production. For real accounts, use the public registration page; public registration cannot create administrator accounts.

## Notes

- The registration endpoint accepts donor, NGO, volunteer, and shelter roles; administrator access must be provisioned by an operator.
- Table list operations currently use DynamoDB scans, suitable for the included demo dataset. Add purpose-built indexes and pagination before using this with large datasets.
- The AWS resources are defined in `template.yaml`; this code does not deploy them automatically.
