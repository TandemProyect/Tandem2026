using Desing.Repositories.RepositoryAtk60.ModulosATK60;
using Xunit;

namespace Desing.Tests
{
    public class Atk60PanelWidthsTests
    {
        [Theory]
        [InlineData(750, new[] { 450, 300 })]
        [InlineData(1050, new[] { 600, 450 })]
        [InlineData(1650, new[] { 600, 600, 450 })]
        [InlineData(2550, new[] { 900, 600, 600, 450 })]
        [InlineData(2400, new[] { 900, 900, 600 })]
        [InlineData(300, new[] { 300 })]
        public void SinRegulable_NoUsa075YEvita030(int lengthMm, int[] expected)
        {
            Assert.Equal(expected, Atk60PanelWidths.Decompose(lengthMm, false));
        }

        [Theory]
        [InlineData(1050, new[] { 750, 300 })]
        [InlineData(1650, new[] { 900, 750 })]
        [InlineData(2400, new[] { 900, 900, 600 })]
        public void ConRegulable_RepartoDeSiempre(int lengthMm, int[] expected)
        {
            Assert.Equal(expected, Atk60PanelWidths.Decompose(lengthMm, true));
        }

        [Fact]
        public void SinRegulable_LargoNoMultiploDe150_UsaElRepartoVoraz()
        {
            Assert.Equal(new[] { 900 }, Atk60PanelWidths.Decompose(1250, false));
        }
    }
}
