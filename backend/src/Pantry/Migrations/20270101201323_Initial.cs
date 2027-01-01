using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Pantry.Migrations;

/// <inheritdoc />
public partial class _20270101201323_Initial : Migration
{
    /// <inheritdoc />
    protected override void Up(MigrationBuilder migrationBuilder)
    {
        migrationBuilder.EnsureSchema(name: "pantry");

        migrationBuilder.CreateTable(
            name: "products",
            schema: "pantry",
            columns: table => new
            {
                id = table.Column<Guid>(type: "uuid", nullable: false),
                name = table.Column<string>(
                    type: "character varying(100)",
                    maxLength: 100,
                    nullable: false
                ),
                household_id = table.Column<Guid>(type: "uuid", nullable: false),
            },
            constraints: table =>
            {
                table.PrimaryKey("pk_products", x => x.id);
            }
        );

        migrationBuilder.CreateTable(
            name: "batches",
            schema: "pantry",
            columns: table => new
            {
                id = table.Column<Guid>(type: "uuid", nullable: false),
                amount = table.Column<int>(type: "integer", nullable: false),
                product_id = table.Column<Guid>(type: "uuid", nullable: false),
                xmin = table.Column<uint>(type: "xid", rowVersion: true, nullable: false),
            },
            constraints: table =>
            {
                table.PrimaryKey("pk_batches", x => x.id);
                table.ForeignKey(
                    name: "fk_batches_products_product_id",
                    column: x => x.product_id,
                    principalSchema: "pantry",
                    principalTable: "products",
                    principalColumn: "id",
                    onDelete: ReferentialAction.Cascade
                );
            }
        );

        migrationBuilder.CreateIndex(
            name: "ix_batches_product_id",
            schema: "pantry",
            table: "batches",
            column: "product_id"
        );

        migrationBuilder.CreateIndex(
            name: "ix_products_household_id",
            schema: "pantry",
            table: "products",
            column: "household_id"
        );
    }

    /// <inheritdoc />
    protected override void Down(MigrationBuilder migrationBuilder)
    {
        migrationBuilder.DropTable(name: "batches", schema: "pantry");

        migrationBuilder.DropTable(name: "products", schema: "pantry");
    }
}
