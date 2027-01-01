FROM apify/actor-node:24
COPY --chown=myuser:myuser package.json ./
RUN npm install --omit=dev --no-audit --no-fund --no-package-lock
COPY --chown=myuser:myuser . ./
CMD ["sh", ".actor/start.sh"]
