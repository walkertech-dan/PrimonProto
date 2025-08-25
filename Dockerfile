# Use a complete and stable version of Node.js based on Debian Bullseye
FROM node:22-bullseye

# Install Python, pip, and FFmpeg, then install yt-dlp with the required flag
RUN apt-get update && \
    apt-get install -y --no-install-recommends ffmpeg python3 python3-pip && \
    pip3 install --break-system-packages yt-dlp

# Set the working directory
WORKDIR /usr/src/app

# Copy package files and install dependencies
COPY package*.json ./
RUN npm cache clean --force
RUN npm install --omit=dev

# Copy the rest of the application code
COPY . .

# Command to run the bot
CMD [ "node", "main.js" ]