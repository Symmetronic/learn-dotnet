FROM --platform=$BUILDPLATFORM mcr.microsoft.com/dotnet/sdk:11.0.101-resolute AS build

ARG TARGETARCH

ENV DOTNET_CLI_TELEMETRY_OPTOUT="1"
ENV DOTNET_NOLOGO="1"

WORKDIR /source

COPY . .

RUN dotnet restore src/Host --locked-mode \
  && dotnet publish src/Host \
    --no-restore \
    --arch "$TARGETARCH" \
    --configuration Release \
    --output /app \
    -p:OpenApiGenerateDocuments=false \
  && mkdir /data-protection-keys

FROM mcr.microsoft.com/dotnet/aspnet:11.0.1-resolute-chiseled

WORKDIR /app

COPY --from=build --chown=$APP_UID:$APP_UID /data-protection-keys /home/app/.aspnet/DataProtection-Keys
COPY --from=build /app .

USER $APP_UID

ENTRYPOINT ["dotnet", "Host.dll"]
