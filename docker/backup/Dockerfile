# Vektor backups: the official Postgres image (same pg_dump version as the database) plus four
# small scripts. No third-party backup image.
FROM postgres:18.7-alpine

RUN apk add --no-cache tzdata \
  && mkdir -p /backups \
  && chown postgres:postgres /backups

COPY --chmod=755 backup.sh scheduler.sh restore.sh verify.sh /usr/local/bin/

ENV BACKUP_DIR=/backups \
    RETENTION_DAYS=14 \
    BACKUP_HOUR=3 \
    TZ=Europe/Amsterdam

USER postgres
VOLUME /backups
ENTRYPOINT ["scheduler.sh"]
