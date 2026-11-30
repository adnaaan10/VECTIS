const createImage = (url) =>
    new Promise((resolve, reject) => {
        const image = new Image();

        image.addEventListener("load", () => resolve(image));
        image.addEventListener("error", (error) => reject(error));

        image.setAttribute("crossOrigin", "anonymous");
        image.src = url;
    });

const cropImage = async (imageSrc, pixelCrop) => {
    const image = await createImage(imageSrc);

    const canvas = document.createElement("canvas");
    const context = canvas.getContext("2d");

    const outputSize = 1200;

    canvas.width = outputSize;
    canvas.height = outputSize;

    context.drawImage(
        image,
        pixelCrop.x,
        pixelCrop.y,
        pixelCrop.width,
        pixelCrop.height,
        0,
        0,
        outputSize,
        outputSize
    );

    return new Promise((resolve, reject) => {
        canvas.toBlob(
            (blob) => {
                if (!blob) {
                    reject(new Error("Image cropping failed."));
                    return;
                }

                const file = new File(
                    [blob],
                    "product-image.jpg",
                    { type: "image/jpeg" }
                );

                resolve(file);
            },
            "image/jpeg",
            0.9
        );
    });
};

export default cropImage;
