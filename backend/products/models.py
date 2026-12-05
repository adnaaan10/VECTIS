import uuid

from django.db import models

from django.utils.text import slugify
from django.db.models.functions import Lower


class Product(models.Model):

    class Status(models.TextChoices):
        DRAFT = "DRAFT", "Draft"
        ACTIVE = "ACTIVE", "Active"
        INACTIVE = "INACTIVE", "Inactive"

    id = models.UUIDField(
        primary_key=True,
        default=uuid.uuid4,
        editable=False
    )

    brand = models.ForeignKey(
        "catalog.Brand",
        on_delete=models.PROTECT,
        related_name="products"
    )

    name = models.CharField(max_length=255)

    slug = models.SlugField(
        max_length=280,
        unique=True,
        blank=True
    )

    model = models.CharField(
        max_length=150,
        blank=True,
        null=True
    )

    short_description = models.TextField(
        blank=True,
        null=True
    )

    description = models.TextField()

    regular_price = models.DecimalField(
        max_digits=10,
        decimal_places=2
    )

    selling_price = models.DecimalField(
        max_digits=10,
        decimal_places=2
    )

    upper_material = models.CharField(
        max_length=100,
        blank=True,
        null=True
    )

    sole_material = models.CharField(
        max_length=100,
        blank=True,
        null=True
    )

    country_of_origin = models.CharField(
        max_length=100,
        blank=True,
        null=True
    )

    status = models.CharField(
        max_length=10,
        choices=Status.choices,
        default=Status.DRAFT
    )

    is_featured = models.BooleanField(default=False)

    is_deleted = models.BooleanField(default=False)

    created_at = models.DateTimeField(auto_now_add=True)

    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["-created_at"]
        constraints = [
            models.CheckConstraint(
                condition=models.Q(regular_price__gt=0),
                name="product_regular_price_positive"
            ),
            models.CheckConstraint(
                condition=models.Q(selling_price__gt=0),
                name="product_selling_price_positive"
            ),
            models.CheckConstraint(
                condition=models.Q(
                    selling_price__lte=models.F("regular_price")
                ),
                name="product_selling_price_lte_regular_price"
            ),
            models.UniqueConstraint(
                "brand",
                Lower("name"),
                name="unique_product_name_per_brand_ci"
            ),
        ]


    def save(self, *args, **kwargs):

        if not self.slug:
            base_slug = slugify(self.name)

            if not base_slug:
                raise ValueError(
                    "Product name must contain valid characters for a slug."
                )
            
            slug = base_slug
            counter = 1

            while Product.objects.filter(slug=slug).exclude(pk=self.pk).exists():
                slug = f"{base_slug}-{counter}"
                counter += 1

            self.slug = slug

        super().save(*args, **kwargs)


    def __str__(self):
        return self.name




class ProductCategory(models.Model):

    id = models.UUIDField(
        primary_key=True,
        default=uuid.uuid4,
        editable=False
    )

    product = models.ForeignKey(
        Product,
        on_delete=models.CASCADE,
        related_name="product_categories"
    )

    category = models.ForeignKey(
        "catalog.Category",
        on_delete=models.PROTECT,
        related_name="product_categories"
    )

    class Meta:
        constraints = [
            models.UniqueConstraint(
                fields=["product", "category"],
                name="unique_product_category"
            )
        ]

    def __str__(self):
        return f"{self.product.name} - {self.category.name}"


class ProductColour(models.Model):

    id = models.UUIDField(
        primary_key=True,
        default=uuid.uuid4,
        editable=False
    )

    product = models.ForeignKey(
        Product,
        on_delete=models.CASCADE,
        related_name="colours"
    )

    colour_name = models.CharField(max_length=100)

    colour_code = models.CharField(max_length=7)

    is_active = models.BooleanField(default=True)

    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        constraints = [
            models.UniqueConstraint(
                "product",
                Lower("colour_name"),
                name="unique_product_colour_name_ci"
            )
        ]

    def __str__(self):
        return f"{self.product.name} - {self.colour_name}"




class ProductColourImage(models.Model):

    id = models.UUIDField(
        primary_key=True,
        default=uuid.uuid4,
        editable=False
    )

    product_colour = models.ForeignKey(
        ProductColour,
        on_delete=models.CASCADE,
        related_name="images"
    )

    image_public_id = models.CharField(max_length=255)

    is_primary = models.BooleanField(default=False)

    display_order = models.PositiveSmallIntegerField(default=0)

    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["display_order", "created_at"]
        constraints = [
            models.UniqueConstraint(
                fields=["product_colour"],
                condition=models.Q(is_primary=True),
                name="unique_primary_product_colour_image"
            ),
            models.UniqueConstraint(
                fields=["product_colour", "display_order"],
                name="unique_display_order_per_product_colour"
            )
        ]

    def __str__(self):
        return f"{self.product_colour} - Image"




class ProductVariant(models.Model):

    class Status(models.TextChoices):
        ACTIVE = "ACTIVE", "Active"
        INACTIVE = "INACTIVE", "Inactive"

    id = models.UUIDField(
        primary_key=True,
        default=uuid.uuid4,
        editable=False
    )

    product_colour = models.ForeignKey(
        ProductColour,
        on_delete=models.CASCADE,
        related_name="variants"
    )

    size = models.ForeignKey(
        "catalog.Size",
        on_delete=models.PROTECT,
        related_name="product_variants"
    )

    sku = models.CharField(
        max_length=100,
        unique=True
    )

    price_override = models.DecimalField(
        max_digits=10,
        decimal_places=2,
        blank=True,
        null=True,
        default=None,
    )

    stock_quantity = models.PositiveIntegerField(default=0)

    reserved_quantity = models.PositiveIntegerField(default=0)

    status = models.CharField(
        max_length=10,
        choices=Status.choices,
        default=Status.ACTIVE
    )

    created_at = models.DateTimeField(auto_now_add=True)

    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        constraints = [
            models.UniqueConstraint(
                fields=["product_colour", "size"],
                name="unique_product_colour_size"
            ),
            models.CheckConstraint(
                condition=models.Q(reserved_quantity__lte=models.F("stock_quantity")),
                name="variant_reserved_lte_stock"
            ),
            models.CheckConstraint(
                condition=models.Q(price_override__gt=0) | models.Q(price_override__isnull=True),
                name="variant_price_override_positive"
            ),
        ]

    @property
    def available_stock(self):
        return self.stock_quantity - self.reserved_quantity

    def __str__(self):
        return (
            f"{self.product_colour.product.name} - "
            f"{self.product_colour.colour_name} - "
            f"UK {self.size.size_uk}"
        )

