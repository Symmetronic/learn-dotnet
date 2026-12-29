using System.Text.Json.Serialization;
using Adapters;
using Health;
using Host;
using Households;
using Microsoft.OpenApi;
using Pantry;
using Shopping;

var builder = WebApplication.CreateBuilder(args);

builder.Services.TrustReverseProxy(builder.Configuration);
builder.Services.AddProblemDetails();
builder.Services.ConfigureHttpJsonOptions(options =>
    options.SerializerOptions.NumberHandling = JsonNumberHandling.Strict
);
builder.Services.AddOpenApi(options =>
{
    options.OpenApiVersion = OpenApiSpecVersion.OpenApi3_1;
    options.CreateSchemaReferenceId = new OpenApiSchemaNames().CreateUniqueName;
});
builder.Services.AddDatabase();
builder.Services.AddHealth();
builder.Services.AddHouseholds();
builder.Services.AddPantry();
builder.Services.AddShopping();

var app = builder.Build();

app.UseForwardedHeaders();
app.UseExceptionHandler();
app.UseStatusCodePages();
app.RejectCrossOriginWrites();

if (app.Environment.IsDevelopment())
{
    _ = app.MapOpenApi();
}

app.MapHealth();
app.MapHouseholds();
app.MapPantry();
app.MapShopping();

await app.RunAsync();
