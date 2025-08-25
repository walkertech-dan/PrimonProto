# Use a complete and stable version of Node.js based on Debian Bullseye
FROM node:22-bullseye

# Install FFmpeg
RUN apt-get update && apt-get install -y --no-install-recommends ffmpeg

# Set the working directory
WORKDIR /usr/src/app

# Copy package files and install dependencies from your original package.json
COPY package*.json ./
RUN npm install --omit=dev

# Copy the rest of the application code
COPY . .

# Command to run the bot
CMD [ "node", "main.js" ]