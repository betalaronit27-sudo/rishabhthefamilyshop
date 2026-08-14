#!/bin/bash

# OOTDiffusion Setup Script for rishabh-shop
# This script sets up OOTDiffusion for local virtual try-on

set -e

echo "Setting up OOTDiffusion for rishabh-shop..."

# Check if conda is available
if ! command -v conda &> /dev/null; then
    echo "Error: conda is not installed. Please install Miniconda or Anaconda first."
    exit 1
fi

# Create conda environment
echo "Creating conda environment 'ootd'..."
conda create -n ootd python==3.10 -y

# Activate environment
echo "Activating environment..."
conda activate ootd

# Install PyTorch
echo "Installing PyTorch..."
pip install torch==2.0.1 torchvision==0.15.2 torchaudio==2.0.2

# Clone OOTDiffusion repo
echo "Cloning OOTDiffusion repository..."
if [ ! -d "OOTDiffusion" ]; then
    git clone https://github.com/levihsu/OOTDiffusion.git
else
    echo "OOTDiffusion directory already exists, skipping clone."
fi

cd OOTDiffusion

# Install requirements
echo "Installing requirements..."
pip install -r requirements.txt

# Create checkpoints directory
mkdir -p checkpoints

# Download models (you'll need to manually download these)
echo "Please download the following models to the checkpoints/ directory:"
echo "1. OOTDiffusion checkpoints from: https://huggingface.co/levihsu/OOTDiffusion"
echo "2. CLIP model: https://huggingface.co/openai/clip-vit-large-patch14"
echo "3. Human parsing model (optional): https://github.com/GoGoDuck912/Self-Correction-Human-Parsing"

echo ""
echo "After downloading models, run the following to test:"
echo "cd OOTDiffusion"
echo "conda activate ootd"
echo "python run/run_ootd.py --model_path path/to/person.jpg --cloth_path path/to/garment.jpg --scale 2.0 --sample 1"

echo ""
echo "Then in another terminal, run the try-on server:"
echo "python ../local_tryon_server.py"

echo "Setup complete! Don't forget to download the model checkpoints."
